import { app, BrowserWindow, Tray, Menu, ipcMain, safeStorage, dialog, nativeImage, session, type IpcMainInvokeEvent } from "electron";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  CeleYouConnectAgent,
  ManufacturerSdkAdapter,
  NativeUsbInspectionAdapter,
  PcscNfcAdapter,
  UsbHidNfcAdapter,
  UsbSerialNfcAdapter,
  type CredentialVault,
  type StoredWorkstationCredentials,
} from "@celeyou/connect-agent";

/** In development `app.getVersion()` returns Electron's version, so read our own package.json first. */
function desktopVersion(): string {
  try {
    const raw = fs.readFileSync(path.join(__dirname, "..", "package.json"), "utf8");
    const v = (JSON.parse(raw) as { version?: string }).version;
    if (v) return v;
  } catch {
    /* fall through */
  }
  return app.getVersion();
}

const APP_DISPLAY_NAME = "CeleYou Connect";
const APP_ID = "com.celeventic.celeyou.connect";
/** Development builds may pair with a plain-HTTP loopback server; packaged builds are HTTPS-only. */
const IS_DEV_BUILD = !app.isPackaged;
const PRODUCTION_SERVER_URL = "https://www.celeventic.com";
const DEV_SERVER_URL = "http://localhost:3000";

// Dedicated identity: own name, own data directory (and therefore its own OS-keychain entry and credential vault).
// Without this an unpackaged build would share the generic "Electron" directory with every other Electron app.
app.setName(APP_DISPLAY_NAME);
app.setPath("userData", path.join(app.getPath("appData"), APP_DISPLAY_NAME));
if (process.platform === "win32") app.setAppUserModelId(APP_ID);

// Two agents on one workstation would race on heartbeats and commands.
const GOT_SINGLE_INSTANCE_LOCK = app.requestSingleInstanceLock();
if (!GOT_SINGLE_INSTANCE_LOCK) app.exit(0);

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let isQuitting = false;

function vaultFilePath(): string {
  return path.join(app.getPath("userData"), "celeyou-workstation-vault.bin");
}

/**
 * Development only: earlier unpackaged builds stored the vault under the generic "Electron" data directory.
 * Best effort: if the OS keychain can still decrypt it, move it to the dedicated directory so pairing survives.
 * If it cannot be decrypted (different keychain entry), the operator simply pairs again; nothing is deleted.
 */
function migrateLegacyDevVault(target: string): StoredWorkstationCredentials | null {
  if (!IS_DEV_BUILD) return null;
  try {
    const legacy = path.join(app.getPath("appData"), "Electron", "celeyou-workstation-vault.bin");
    if (!fs.existsSync(legacy) || !safeStorage.isEncryptionAvailable()) return null;
    const creds = JSON.parse(safeStorage.decryptString(fs.readFileSync(legacy))) as StoredWorkstationCredentials;
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, safeStorage.encryptString(JSON.stringify(creds)), { mode: 0o600 });
    return creds;
  } catch {
    return null;
  }
}

function createOsKeychainVault(): CredentialVault {
  return {
    async load(): Promise<StoredWorkstationCredentials | null> {
      const p = vaultFilePath();
      if (!fs.existsSync(p)) return migrateLegacyDevVault(p);
      try {
        const raw = fs.readFileSync(p);
        if (!safeStorage.isEncryptionAvailable()) {
          throw new Error("OS keychain encryption unavailable on this runtime.");
        }
        const jsonStr = safeStorage.decryptString(raw);
        return JSON.parse(jsonStr) as StoredWorkstationCredentials;
      } catch {
        return null;
      }
    },
    async save(creds: StoredWorkstationCredentials): Promise<void> {
      if (!safeStorage.isEncryptionAvailable()) {
        throw new Error(
          "OS keychain / DPAPI encryption (safeStorage) is required to persist workstation secrets securely."
        );
      }
      const encrypted = safeStorage.encryptString(JSON.stringify(creds));
      fs.mkdirSync(path.dirname(vaultFilePath()), { recursive: true });
      fs.writeFileSync(vaultFilePath(), encrypted, { mode: 0o600 });
    },
    async clear(): Promise<void> {
      const p = vaultFilePath();
      if (fs.existsSync(p)) fs.unlinkSync(p);
    },
  };
}

const agent = new CeleYouConnectAgent({
  adapters: [
    new PcscNfcAdapter(),
    new UsbHidNfcAdapter(),
    new UsbSerialNfcAdapter(),
    new NativeUsbInspectionAdapter(),
    new ManufacturerSdkAdapter(),
  ],
  vault: createOsKeychainVault(),
  allowInsecureLocalhost: IS_DEV_BUILD,
});

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 920,
    height: 680,
    minWidth: 780,
    minHeight: 580,
    title: "CeleYou Connect — Production Hardware Bridge",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      webviewTag: false,
      spellcheck: false,
    },
  });

  // Local, static UI only: never navigate away, never open child windows, never host <webview>.
  const wc = mainWindow.webContents;
  wc.setWindowOpenHandler(() => ({ action: "deny" }));
  wc.on("will-navigate", (ev) => ev.preventDefault());
  wc.on("will-redirect", (ev) => ev.preventDefault());
  wc.on("will-attach-webview", (ev) => ev.preventDefault());

  mainWindow.loadFile(path.join(__dirname, "renderer", "index.html"));

  mainWindow.on("close", (ev) => {
    if (!isQuitting) {
      ev.preventDefault();
      mainWindow?.hide();
    }
  });
}

function createTray() {
  // Minimal 16x16 empty fallback icon if no bundled asset exists at runtime
  const icon = nativeImage.createEmpty();
  tray = new Tray(icon);
  tray.setToolTip("CeleYou Connect");
  const updateMenu = () => {
    const snap = agent.getStatus();
    const menu = Menu.buildFromTemplate([
      { label: `Status: ${snap.connectionState}`, enabled: false },
      { label: `Workstation: ${snap.workstationCode ?? "Unpaired"}`, enabled: false },
      { label: `Readers Detected: ${snap.devices.length}`, enabled: false },
      { type: "separator" },
      { label: "Open Console", click: () => mainWindow?.show() },
      { label: "Refresh Readers", click: () => void agent.discoverAllDevices() },
      { type: "separator" },
      {
        label: "Quit CeleYou Connect",
        click: () => {
          isQuitting = true;
          agent.stop();
          app.quit();
        },
      },
    ]);
    tray?.setContextMenu(menu);
  };
  updateMenu();
  agent.onStatus(() => updateMenu());
  tray.on("click", () => mainWindow?.show());
}

function parsePairPayload(raw: unknown): { serverBaseUrl: string; workstationCode: string; pairingCode: string } {
  if (!raw || typeof raw !== "object") throw new Error("Invalid pairing request.");
  const r = raw as Record<string, unknown>;
  const str = (k: string, max: number, re: RegExp) => {
    const v = typeof r[k] === "string" ? (r[k] as string).trim() : "";
    if (!v || v.length > max || !re.test(v)) throw new Error(`Invalid ${k}.`);
    return v;
  };
  return {
    serverBaseUrl: str("serverBaseUrl", 300, /^https?:\/\/\S+$/i), // full policy enforced by the agent (HTTPS-only, dev loopback exception)
    workstationCode: str("workstationCode", 60, /^[A-Za-z0-9._-]+$/),
    pairingCode: str("pairingCode", 80, /^[A-Za-z0-9._-]+$/),
  };
}

app.on("second-instance", () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  }
});

app.whenReady().then(async () => {
  if (!GOT_SINGLE_INSTANCE_LOCK) return;
  await agent.initialize();
  createWindow();
  createTray();
  agent.start(desktopVersion());

  agent.onStatus((snap) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send("celeyou:status", snap);
    }
  });

  // No renderer permission (camera, notifications, USB, etc.) is ever granted.
  session.defaultSession.setPermissionRequestHandler((_wc, _permission, callback) => callback(false));
  session.defaultSession.setPermissionCheckHandler(() => false);

  const trustedRendererUrl = pathToFileURL(path.join(__dirname, "renderer", "index.html")).href;
  /** Only our own bundled page may call privileged IPC. */
  const handle = <A extends unknown[], R>(channel: string, fn: (...args: A) => R | Promise<R>) =>
    ipcMain.handle(channel, (ev: IpcMainInvokeEvent, ...args: unknown[]) => {
      if (ev.senderFrame?.url !== trustedRendererUrl) {
        throw new Error("Blocked: IPC call from an untrusted frame.");
      }
      return fn(...(args as A));
    });

  handle("celeyou:get-status", () => agent.getStatus());
  handle("celeyou:get-config", () => ({
    isDevelopmentBuild: IS_DEV_BUILD,
    defaultServerUrl: IS_DEV_BUILD ? DEV_SERVER_URL : PRODUCTION_SERVER_URL,
    appVersion: desktopVersion(),
  }));
  handle("celeyou:discover", () => agent.discoverAllDevices());
  handle("celeyou:pair", async (payload: unknown) => {
    const p = parsePairPayload(payload);
    const creds = await agent.pair({ ...p, appVersion: desktopVersion() });
    agent.start(desktopVersion());
    return {
      workstationCode: creds.workstationCode,
      workstationName: creds.workstationName,
    };
  });
  handle("celeyou:unpair", async () => {
    await agent.unpair();
    return true;
  });
  handle("celeyou:export-diagnostics", async () => {
    const diag = await agent.collectRedactedDiagnostics();
    const res = await dialog.showSaveDialog({
      title: "Export Redacted Diagnostics",
      defaultPath: `celeyou-connect-diagnostics-${Date.now()}.json`,
      filters: [{ name: "JSON", extensions: ["json"] }],
    });
    if (!res.canceled && res.filePath) {
      fs.writeFileSync(res.filePath, JSON.stringify(diag, null, 2), "utf8");
      return { saved: true, path: res.filePath };
    }
    return { saved: false };
  });
});

app.on("before-quit", () => {
  isQuitting = true;
  void agent.dispose(); // stops polling and releases the PC/SC context
});
