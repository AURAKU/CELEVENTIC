const api = window.celeYouConnect;

/** Device strings (manufacturer, model, serial, driver text…) come from USB descriptors and are NOT trusted. */
function esc(v) {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Default server comes from the main process: live HTTPS site in installed builds, localhost only in development builds.
api.getConfig().then((cfg) => {
  const input = document.getElementById("serverUrl");
  if (input && !input.value) input.value = cfg.defaultServerUrl;
  if (input) input.placeholder = "Server URL";
  const mode = document.getElementById("buildMode");
  if (mode) mode.textContent = cfg.isDevelopmentBuild ? `Development build v${cfg.appVersion} — localhost allowed` : `v${cfg.appVersion}`;
});

function render(snap) {
  const badge = document.getElementById("statusBadge");
  badge.textContent = snap.connectionState;
  badge.className = `badge ${snap.connectionState}`;

  const wsMeta = document.getElementById("wsMeta");
  wsMeta.textContent = snap.workstationCode
    ? `Workstation: ${snap.workstationCode} (${snap.workstationName || ""}) · Last heartbeat: ${snap.lastHeartbeatAtIso || "pending"}${snap.lastError ? ` · Error: ${snap.lastError}` : ""}`
    : "Not paired. Mint a 15-minute single-use pairing code in Celeventic Admin → Production Hub → Workstations.";

  const devicesEl = document.getElementById("devicesList");
  if (!snap.devices || snap.devices.length === 0) {
    devicesEl.textContent =
      "No compatible USB NFC readers detected. Connect a USB reader and click Scan Readers (automatic polling runs every 2s).";
  } else {
    devicesEl.innerHTML = snap.devices
      .map((d) => {
        const canWrite = d.capabilities && d.capabilities.writeNdef === "SUPPORTED";
        const diag = d.diagnostics || {};
        const interfacesText = Array.isArray(diag.interfaces) ? diag.interfaces.join(", ") : d.connectionProtocol || "—";
        const adaptersText = Array.isArray(diag.compatibleAdapters) ? diag.compatibleAdapters.join(" · ") : d.adapterType;
        const chipsText = Array.isArray(diag.knownChipCompatibility) ? diag.knownChipCompatibility.join(" · ") : "Unverified";
        const missingText = Array.isArray(diag.missingDriversOrSdks) ? diag.missingDriversOrSdks.join(" · ") : "None";
        const warnText = !canWrite
          ? `<div style="margin-top:6px;padding:7px 9px;border-radius:6px;background:#fef3c7;border:1px solid #f59e0b;color:#92400e;font-size:12px;">⚠ <strong>Incompatible / Not Ready to Write (${esc(d.compatibilityStatus)}):</strong> ${esc(d.driverGuidance || "Read-only or undocumented USB protocol.")}</div>`
          : `<div style="margin-top:6px;padding:7px 9px;border-radius:6px;background:#dcfce7;border:1px solid #22c55e;color:#166534;font-size:12px;">✓ NDEF Read/Write interface detected (${esc(d.connectionProtocol)})</div>`;
        return `<div style="padding:10px 0;border-bottom:1px solid #f1f5f9;">
            <strong>${esc(d.manufacturer)} ${esc(d.model)}</strong> (${esc(d.adapterType)}) · Status: <em>${esc(d.compatibilityStatus)}</em>
            <div class="muted">VID:PID <strong>${esc(d.vendorId || "—")}:${esc(d.productId || "—")}</strong> · Serial: ${esc(d.serialNumber || "—")} · Driver: ${esc(diag.driverStatus || "OS detected")}</div>
            <div class="muted">Interfaces &amp; Protocols: ${esc(interfacesText)} · ${esc(d.connectionProtocol || "—")}</div>
            <div class="muted">Capabilities: Read NDEF=${esc(d.capabilities?.readNdef || "UNKNOWN")} · Write NDEF=${esc(d.capabilities?.writeNdef || "UNKNOWN")} · Read UID=${esc(d.capabilities?.readUid || "UNKNOWN")}</div>
            <div class="muted">Adapters: ${esc(adaptersText)}</div>
            <div class="muted">Known Chips: ${esc(chipsText)}</div>
            <div class="muted">Missing Drivers / SDKs: ${esc(missingText)}</div>
            ${warnText}
          </div>`;
      })
      .join("");
  }
}

document.getElementById("pairForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const msg = document.getElementById("pairMsg");
  msg.textContent = "Pairing...";
  try {
    const out = await api.pair({
      serverBaseUrl: document.getElementById("serverUrl").value,
      workstationCode: document.getElementById("wsCode").value,
      pairingCode: document.getElementById("pairingCode").value,
    });
    msg.textContent = `Paired with ${out.workstationCode}. Credentials stored in OS keychain.`;
  } catch (err) {
    msg.textContent = err.message || "Pairing failed.";
  }
});

document.getElementById("btnDiscover").addEventListener("click", () => api.discover());
document.getElementById("btnDiag").addEventListener("click", () => api.exportDiagnostics());
document.getElementById("btnUnpair").addEventListener("click", () => api.unpair());

api.onStatusChange(render);
api.getStatus().then(render);
