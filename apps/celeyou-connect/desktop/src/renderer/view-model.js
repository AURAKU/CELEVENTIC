/**
 * Pure view logic for the CeleYou Connect window (no DOM access) so it can be unit-tested in plain Node.
 * Loaded as a normal <script> in the renderer (exposes `ConnectViewModel`) and as a CommonJS module in tests.
 *
 * Workstation CONNECTION state and NFC HARDWARE state are derived separately and never mixed.
 */
(function (root) {
  "use strict";

  var FRESH_CODE_STEPS =
    "To get a fresh code: sign in to Celeventic Admin \u2192 CeleYou Production Hub \u2192 Workstations, open the workstation, and choose \u201cRotate pairing code\u201d. Codes are single-use and expire after 15 minutes.";

  /**
   * UNPAIRED        -> pairing form visible.
   * CONNECTED       -> paired (CONNECTING / ONLINE / RECONNECTING): pairing form HIDDEN, Pair action impossible.
   * REAUTH_REQUIRED -> server rejected the saved credentials: pairing form visible with explanation.
   */
  function deriveMode(snap) {
    if (!snap || !snap.workstationCode) return "UNPAIRED";
    if (snap.connectionState === "UNAUTHORIZED") return "REAUTH_REQUIRED";
    return "CONNECTED";
  }

  function relativeTime(iso, now) {
    if (!iso) return "pending";
    var t = Date.parse(iso);
    if (isNaN(t)) return "pending";
    var s = Math.max(0, Math.round(((now || Date.now()) - t) / 1000));
    if (s < 5) return "just now";
    if (s < 60) return s + " s ago";
    if (s < 3600) return Math.floor(s / 60) + " min ago";
    return Math.floor(s / 3600) + " h ago";
  }

  function connectionProblem(lastError) {
    if (!lastError) return null;
    if (/credentials rejected|revoked|unauthori[sz]ed/i.test(lastError)) {
      return "The server rejected this workstation\u2019s saved credentials (it may have been revoked or re-paired elsewhere). Generate a fresh pairing code and pair again.";
    }
    if (/heartbeat failed \(5\d\d\)/i.test(lastError)) return "The server reported a temporary problem. Reconnecting automatically.";
    return "Connection to the server was interrupted. Reconnecting automatically; saved credentials are kept.";
  }

  function statusLabel(snap) {
    switch (snap && snap.connectionState) {
      case "ONLINE": return "Online";
      case "CONNECTING": return "Connecting\u2026";
      case "RECONNECTING": return "Reconnecting\u2026";
      case "UNAUTHORIZED": return "Re-pairing required";
      default: return "Not paired";
    }
  }

  function deriveView(snap, now) {
    var mode = deriveMode(snap);
    var devices = (snap && snap.devices) || [];
    return {
      mode: mode,
      showPairForm: mode !== "CONNECTED",
      showConnectedPanel: mode === "CONNECTED",
      showReauthBanner: mode === "REAUTH_REQUIRED",
      badge: snap ? snap.connectionState : "UNPAIRED",
      statusLabel: statusLabel(snap),
      workstationName: snap && snap.workstationName ? snap.workstationName : snap && snap.workstationCode ? snap.workstationCode : "",
      workstationCode: (snap && snap.workstationCode) || "",
      server: (snap && snap.serverBaseUrl) || "\u2014",
      lastHeartbeat: relativeTime(snap && snap.lastHeartbeatAtIso, now),
      lastHeartbeatIso: (snap && snap.lastHeartbeatAtIso) || null,
      hardwareCount: devices.length,
      canReconnect: mode === "CONNECTED",
      connectionProblem: connectionProblem(snap && snap.lastError),
      // Prefill only the NON-secret workstation code when re-pairing is required.
      prefillWorkstationCode: mode === "REAUTH_REQUIRED" ? snap.workstationCode : "",
    };
  }

  /** Text + behaviour for a failed pair result coming from the main process. Never echoes the code. */
  function describePairFailure(result) {
    var parts = [result && result.message ? result.message : "Pairing could not be completed."];
    if (result && result.needsFreshCode) parts.push((result.freshCodeSteps || FRESH_CODE_STEPS));
    return { text: parts.join(" "), clearCode: Boolean(result && result.clearCode) };
  }

  /** Single-flight guard: returns a function that runs `fn` once at a time; duplicate calls are ignored. */
  function singleFlight(fn) {
    var busy = false;
    return function () {
      if (busy) return Promise.resolve({ ignored: true });
      busy = true;
      var args = arguments;
      return Promise.resolve()
        .then(function () { return fn.apply(null, args); })
        .then(
          function (v) { busy = false; return v; },
          function (e) { busy = false; throw e; }
        );
    };
  }

  var api = {
    FRESH_CODE_STEPS: FRESH_CODE_STEPS,
    deriveMode: deriveMode,
    deriveView: deriveView,
    describePairFailure: describePairFailure,
    relativeTime: relativeTime,
    singleFlight: singleFlight,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.ConnectViewModel = api;
})(typeof window !== "undefined" ? window : this);
