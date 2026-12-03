const api = window.celeYouConnect;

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
      "No compatible USB NFC readers detected. Connect a PC/SC CCID reader (ACR122U / ACR1252U / Identiv / OMNIKEY) and click Scan Readers.";
  } else {
    devicesEl.innerHTML = snap.devices
      .map(
        (d) =>
          `<div style="padding:8px 0;border-bottom:1px solid #f1f5f9;">
            <strong>${d.manufacturer} ${d.model}</strong> (${d.adapterType}) · Status: <em>${d.compatibilityStatus}</em>
            <div class="muted">Write NDEF: ${d.capabilities.writeNdef} · Read NDEF: ${d.capabilities.readNdef} · VID/PID: ${d.vendorId || "—"}:${d.productId || "—"}</div>
          </div>`
      )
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
