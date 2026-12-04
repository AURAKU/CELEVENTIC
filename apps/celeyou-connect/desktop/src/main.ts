import { app, BrowserWindow, Tray, Menu, ipcMain, safeStorage, dialog, nativeImage } from "electron";
import fs from "node:fs";
import path from "node:path";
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

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let isQuitting = false;

function vaultFilePath(): string {
  return path.join(app.getPath("userData"), "celeyou-workstation-vault.bin");
}

function createOsKeychainVault(): CredentialVault {
  return {
    async load(): Promise<StoredWorkstationCredentials | null> {
      const p = vaultFilePath();
      if (!fs.existsSync(p)) return null;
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
    },
  });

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

app.whenReady().then(async () => {
  await agent.initialize();
  createWindow();
  createTray();
  agent.start(desktopVersion());

  agent.onStatus((snap) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send("celeyou:status", snap);
    }
  });

  ipcMain.handle("celeyou:get-status", () => agent.getStatus());
  ipcMain.handle("celeyou:discover", () => agent.discoverAllDevices());
  ipcMain.handle(
    "celeyou:pair",
    async (_ev, payload: { serverBaseUrl: string; workstationCode: string; pairingCode: string }) => {
      const creds = await agent.pair({
        ...payload,
        appVersion: desktopVersion(),
      });
      agent.start(desktopVersion());
      return {
        workstationCode: creds.workstationCode,
        workstationName: creds.workstationName,
      };
    }
  );
  ipcMain.handle("celeyou:unpair", async () => {
    await agent.unpair();
    return true;
  });
  ipcMain.handle("celeyou:export-diagnostics", async () => {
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
  agent.stop();
});
