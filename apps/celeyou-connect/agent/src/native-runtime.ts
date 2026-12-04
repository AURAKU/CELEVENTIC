/**
 * Native dependency runtime diagnostics.
 *
 * Native addons (PC/SC, HID, serial, libusb) are compiled for a specific JavaScript runtime. The same source tree can be
 * executed by plain Node.js (standalone agent, tests) or by Electron (desktop app), and the two have different native
 * module ABI numbers (`process.versions.modules`). When a binding was built for the other runtime, `require()` fails with
 * an opaque dlopen message. This module turns that failure into an accurate category and an actionable remediation.
 *
 * It never fakes success: callers must keep reporting the transport as unavailable.
 */

export type NativeLoadFailureCategory =
  | "ABI_MISMATCH" // built for a different Node/Electron ABI
  | "BINARY_MISSING" // package installed but compiled .node/prebuild absent (install script skipped or failed)
  | "MODULE_MISSING" // package itself not installed
  | "ARCH_MISMATCH" // wrong CPU architecture binary
  | "OS_LIBRARY_MISSING" // shared library / OS service dependency missing
  | "UNKNOWN";

export type NativeRuntimeInfo = {
  runtime: "electron" | "node";
  nodeVersion: string;
  electronVersion: string | null;
  abi: string;
  platform: NodeJS.Platform;
  arch: string;
};

export type NativeLoadDiagnosis = {
  moduleName: string;
  category: NativeLoadFailureCategory;
  /** One sentence for logs / UI, always states what is wrong. */
  summary: string;
  /** What an administrator or developer should do next. No Terminal step is suggested for installed (packaged) builds. */
  remediation: string;
  runtime: NativeRuntimeInfo;
  /** ABI the binary was built for, when the loader reports it. */
  builtForAbi: string | null;
  rawMessage: string;
};

export function getNativeRuntimeInfo(): NativeRuntimeInfo {
  const electronVersion = process.versions.electron ?? null;
  return {
    runtime: electronVersion ? "electron" : "node",
    nodeVersion: process.versions.node,
    electronVersion,
    abi: process.versions.modules,
    platform: process.platform,
    arch: process.arch,
  };
}

function isPackagedElectron(): boolean {
  // `process.defaultApp` is true only when Electron was started as `electron <path>` (development).
  return Boolean(process.versions.electron) && (process as unknown as { defaultApp?: boolean }).defaultApp !== true;
}

export function diagnoseNativeLoadFailure(moduleName: string, err: unknown, runtime: NativeRuntimeInfo = getNativeRuntimeInfo()): NativeLoadDiagnosis {
  const raw = err instanceof Error ? err.message : String(err ?? "unknown error");
  const code = (err as { code?: string } | null)?.code ?? "";
  const runtimeLabel = runtime.runtime === "electron" ? `Electron ${runtime.electronVersion} (ABI ${runtime.abi})` : `Node.js ${runtime.nodeVersion} (ABI ${runtime.abi})`;
  const packaged = runtime.runtime === "electron" && isPackagedElectron();

  const base = { moduleName, runtime, rawMessage: raw.slice(0, 400) };

  // "...was compiled against a different Node.js version using NODE_MODULE_VERSION 133. This version of Node.js requires NODE_MODULE_VERSION 137."
  const abiMatch = raw.match(/NODE_MODULE_VERSION\s+(\d+)/i);
  if (abiMatch) {
    const builtFor = abiMatch[1];
    return {
      ...base,
      category: "ABI_MISMATCH",
      builtForAbi: builtFor,
      summary: `${moduleName} was built for native ABI ${builtFor} but this process is ${runtimeLabel}.`,
      remediation: packaged
        ? "This installation is damaged or from a mismatched build. Reinstall CeleYou Connect using the official installer for this operating system; no Terminal commands are needed."
        : runtime.runtime === "electron"
          ? "Developer build: run `npm run rebuild:native` in apps/celeyou-connect/desktop (rebuilds for Electron). The standalone agent keeps its own Node build and is not affected."
          : "Standalone agent: run `npm rebuild` in apps/celeyou-connect/agent (rebuilds for this Node.js). The desktop app keeps its own Electron build and is not affected.",
    };
  }

  if (/incompatible architecture|wrong ELF class|not a valid Win32 application|mach-o.*arch|have 'x86_64', need 'arm64'|have 'arm64', need 'x86_64'/i.test(raw)) {
    return {
      ...base,
      category: "ARCH_MISMATCH",
      builtForAbi: null,
      summary: `${moduleName} contains a binary for a different CPU architecture than this ${runtime.arch} machine.`,
      remediation: packaged
        ? `Install the CeleYou Connect build made for ${runtime.platform}-${runtime.arch}.`
        : `Reinstall dependencies on this machine (npm ci) so the ${runtime.platform}-${runtime.arch} binary is built or downloaded.`,
    };
  }

  if (code === "MODULE_NOT_FOUND" || /Cannot find module '([^']+)'/.test(raw)) {
    const missing = raw.match(/Cannot find module '([^']+)'/)?.[1] ?? moduleName;
    const isBinary = /\.node['"]?$|build\/Release|prebuilds|bindings/i.test(missing) || /Could not locate the bindings file|No native build was found/i.test(raw);
    if (!isBinary && (missing === moduleName || missing.startsWith(moduleName))) {
      return {
        ...base,
        category: "MODULE_MISSING",
        builtForAbi: null,
        summary: `${moduleName} is not installed. Readers that depend on it are unavailable.`,
        remediation: packaged
          ? "Reinstall CeleYou Connect using the official installer."
          : "Run `npm ci` in the agent/desktop folder (optional native dependencies must be allowed to install).",
      };
    }
  }

  if (/Could not locate the bindings file|No native build was found|Cannot find module '.*\.node'|prebuild.*not found|was not found.*\.node/i.test(raw)) {
    return {
      ...base,
      category: "BINARY_MISSING",
      builtForAbi: null,
      summary: `${moduleName} is installed but has no compiled binary for ${runtime.platform}-${runtime.arch}.`,
      remediation: packaged
        ? "Reinstall CeleYou Connect using the official installer for this operating system."
        : "Developer build: the native install step was skipped or failed. Ensure a C++ toolchain is present (Xcode CLT on macOS, MSVC Build Tools on Windows) in a checkout path WITHOUT spaces, then reinstall dependencies.",
    };
  }

  if (/lib[a-z0-9_.-]+\.(so|dylib)|dll|The specified module could not be found|PCSC|pcsclite|SCardEstablishContext|No such file or directory.*(pcsc|libusb)/i.test(raw)) {
    const isPcsc = /pcsc|SCard/i.test(raw) || /pcsc/i.test(moduleName);
    return {
      ...base,
      category: "OS_LIBRARY_MISSING",
      builtForAbi: null,
      summary: `${moduleName} could not reach a required operating-system component.`,
      remediation: isPcsc
        ? runtime.platform === "win32"
          ? "Start the Windows 'Smart Card' service (SCardSvr) and confirm the reader driver is installed in Device Manager."
          : runtime.platform === "darwin"
            ? "macOS provides PC/SC built in; reconnect the reader and confirm it appears in System Information → USB."
            : "Install and start the PC/SC daemon (pcscd) and the reader's CCID driver package."
        : "Install the operating-system runtime library named in the raw message, then restart CeleYou Connect.",
    };
  }

  return {
    ...base,
    category: "UNKNOWN",
    builtForAbi: null,
    summary: `${moduleName} failed to load: ${raw.slice(0, 160)}`,
    remediation: "Export redacted diagnostics from CeleYou Connect and send them to the CeleYou technical administrator.",
  };
}

/** Compact one-line message for adapter `runtimeMessage` / `initError` fields. */
export function formatNativeLoadDiagnosis(d: NativeLoadDiagnosis): string {
  return `[${d.category}] ${d.summary} ${d.remediation}`;
}
