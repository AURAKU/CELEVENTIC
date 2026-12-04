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

const VM = window.ConnectViewModel;
const $ = (id) => document.getElementById(id);
let lastSnap = null;
let pairingBusy = false;

function setBusy(busy) {
  pairingBusy = busy;
  $("btnPair").disabled = busy;
  $("pairSpinner").hidden = !busy;
  $("pairLabel").textContent = busy ? "Pairing…" : "Pair & Connect";
  for (const id of ["serverUrl", "wsCode", "pairingCode"]) $(id).disabled = busy;
}

function render(snap) {
  lastSnap = snap;
  const v = VM.deriveView(snap, Date.now());

  const badge = $("statusBadge");
  badge.textContent = v.statusLabel;
  badge.className = `badge ${v.badge}`;

  // The pairing form is HIDDEN while paired; the Pair action cannot be reached at all.
  $("pairCard").hidden = !v.showPairForm;
  $("connectedCard").hidden = !v.showConnectedPanel;
  $("reauthBanner").hidden = !v.showReauthBanner;
  $("wsMeta").textContent = v.workstationCode
    ? `${v.workstationName} · ${v.statusLabel}`
    : "Not paired. Mint a 15-minute single-use pairing code in Celeventic Admin → Production Hub → Workstations.";

  if (v.showConnectedPanel) {
    $("cWsName").textContent = v.workstationName;
    $("cStatus").textContent = v.statusLabel;
    $("cServer").textContent = v.server;
    $("cHeartbeat").textContent = v.lastHeartbeatIso ? `${v.lastHeartbeat} (${v.lastHeartbeatIso})` : "pending";
    $("cHardware").textContent = String(v.hardwareCount);
    const prob = $("cProblem");
    prob.hidden = !v.connectionProblem;
    prob.textContent = v.connectionProblem || "";
    $("btnReconnect").disabled = !v.canReconnect;
  }
  if (v.showPairForm && v.prefillWorkstationCode && !$("wsCode").value) $("wsCode").value = v.prefillWorkstationCode;

  // Hardware section: NFC reader state only. Workstation/authentication problems are never shown here.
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

const submitPairing = VM.singleFlight(async () => {
  const msg = $("pairMsg");
  if (VM.deriveMode(lastSnap) === "CONNECTED") {
    msg.textContent = "Already paired and connected. Your pairing code was not used.";
    $("pairingCode").value = "";
    return;
  }
  setBusy(true);
  msg.textContent = "Pairing…";
  try {
    const out = await api.pair({
      serverBaseUrl: $("serverUrl").value,
      workstationCode: $("wsCode").value,
      pairingCode: $("pairingCode").value,
    });
    if (out && out.ok) {
      $("pairingCode").value = ""; // a consumed code is never kept or shown again
      msg.textContent = `Paired with ${out.workstationCode}. Credentials stored in the OS keychain.`;
    } else {
      const f = VM.describePairFailure(out);
      if (f.clearCode) $("pairingCode").value = "";
      msg.textContent = f.text;
    }
  } catch {
    msg.textContent = "Pairing could not be completed. Try again or contact your administrator.";
  } finally {
    setBusy(false);
  }
});

$("pairForm").addEventListener("submit", (e) => {
  e.preventDefault();
  if (pairingBusy) return;
  void submitPairing();
});

const reconnect = VM.singleFlight(async () => {
  const msg = $("cMsg");
  $("btnReconnect").disabled = true;
  msg.textContent = "Reconnecting with saved credentials…";
  try {
    const r = await api.reconnect();
    msg.textContent = r && r.ok ? "Reconnecting — status will update in a moment." : (r && r.message) || "Reconnect failed.";
  } catch {
    msg.textContent = "Reconnect failed.";
  } finally {
    setTimeout(() => { if (lastSnap) render(lastSnap); }, 1500);
  }
});
$("btnReconnect").addEventListener("click", () => void reconnect());

$("btnOpenHub").addEventListener("click", async () => {
  const r = await api.openHub().catch(() => ({ ok: false }));
  $("cMsg").textContent = r && r.ok ? "Opened the Production Hub in your browser." : (r && r.message) || "Could not open the Production Hub.";
});

// The confirmation is a native dialog shown by the main process (cannot be bypassed from here).
const unpair = VM.singleFlight(async () => {
  const r = await api.unpair().catch(() => ({ ok: false }));
  if (r && r.ok && r.unpaired) {
    $("pairMsg").textContent = "Unpaired. Enter a NEW pairing code to connect again.";
    $("pairingCode").value = "";
  } else if (r && r.ok) {
    $("cMsg").textContent = "Unpair cancelled. Still connected.";
  }
});
$("btnUnpair").addEventListener("click", () => void unpair());

$("btnDiscover").addEventListener("click", () => api.discover());
$("btnDiag").addEventListener("click", () => api.exportDiagnostics());

api.onStatusChange(render);
api.getStatus().then(render);
// Keep the relative "last heartbeat" text fresh without any network traffic.
setInterval(() => { if (lastSnap) render(lastSnap); }, 5000);
