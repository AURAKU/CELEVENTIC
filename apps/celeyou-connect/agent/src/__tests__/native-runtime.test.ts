import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { diagnoseNativeLoadFailure, formatNativeLoadDiagnosis, getNativeRuntimeInfo, type NativeRuntimeInfo } from "../native-runtime";

const nodeRt: NativeRuntimeInfo = { runtime: "node", nodeVersion: "24.21.0", electronVersion: null, abi: "137", platform: "darwin", arch: "arm64" };
const electronRt: NativeRuntimeInfo = { runtime: "electron", nodeVersion: "22.16.0", electronVersion: "35.7.5", abi: "133", platform: "darwin", arch: "arm64" };

describe("native runtime diagnostics", () => {
  it("reports the current runtime honestly", () => {
    const info = getNativeRuntimeInfo();
    assert.equal(info.abi, process.versions.modules);
    assert.equal(info.runtime, process.versions.electron ? "electron" : "node");
  });

  it("classifies a NODE_MODULE_VERSION mismatch and names both ABIs, with a Node-specific fix", () => {
    const err = new Error(
      "The module '/x/pcsclite.node' was compiled against a different Node.js version using NODE_MODULE_VERSION 133. This version of Node.js requires NODE_MODULE_VERSION 137."
    );
    const d = diagnoseNativeLoadFailure("@pokusew/pcsclite", err, nodeRt);
    assert.equal(d.category, "ABI_MISMATCH");
    assert.equal(d.builtForAbi, "133");
    assert.match(d.summary, /ABI 133/);
    assert.match(d.summary, /Node\.js 24\.21\.0 \(ABI 137\)/);
    assert.match(d.remediation, /npm rebuild/);
    assert.match(d.remediation, /desktop app keeps its own/);
  });

  it("gives the Electron-specific fix for the opposite mismatch", () => {
    const err = new Error("... compiled against a different Node.js version using NODE_MODULE_VERSION 137. This version of Node.js requires NODE_MODULE_VERSION 133.");
    const d = diagnoseNativeLoadFailure("@pokusew/pcsclite", err, electronRt);
    assert.equal(d.category, "ABI_MISMATCH");
    assert.match(d.remediation, /rebuild:native/);
    assert.match(d.remediation, /standalone agent keeps its own/);
  });

  it("distinguishes a missing package from a missing compiled binary", () => {
    const missingPkg = Object.assign(new Error("Cannot find module 'node-hid'"), { code: "MODULE_NOT_FOUND" });
    assert.equal(diagnoseNativeLoadFailure("node-hid", missingPkg, nodeRt).category, "MODULE_MISSING");
    const noBinary = new Error("Could not locate the bindings file. Tried: /a/build/Release/HID.node");
    assert.equal(diagnoseNativeLoadFailure("node-hid", noBinary, nodeRt).category, "BINARY_MISSING");
  });

  it("detects wrong CPU architecture", () => {
    const err = new Error("dlopen(/x/HID.node, 0x0001): tried: '/x/HID.node' (mach-o file, but is an incompatible architecture (have 'x86_64', need 'arm64'))");
    assert.equal(diagnoseNativeLoadFailure("node-hid", err, nodeRt).category, "ARCH_MISMATCH");
  });

  it("points PC/SC OS-service problems at the right platform step", () => {
    const err = new Error("SCardEstablishContext error: Service not available");
    const win = diagnoseNativeLoadFailure("@pokusew/pcsclite", err, { ...nodeRt, platform: "win32" });
    assert.equal(win.category, "OS_LIBRARY_MISSING");
    assert.match(win.remediation, /SCardSvr/);
    const lin = diagnoseNativeLoadFailure("@pokusew/pcsclite", err, { ...nodeRt, platform: "linux" });
    assert.match(lin.remediation, /pcscd/);
  });

  it("falls back to an UNKNOWN category that still asks for redacted diagnostics", () => {
    const d = diagnoseNativeLoadFailure("usb", new Error("something odd"), nodeRt);
    assert.equal(d.category, "UNKNOWN");
    assert.match(d.remediation, /redacted diagnostics/);
    assert.match(formatNativeLoadDiagnosis(d), /^\[UNKNOWN\]/);
  });
});
