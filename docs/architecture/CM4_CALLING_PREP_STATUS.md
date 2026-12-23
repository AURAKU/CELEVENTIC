# CM-4 Calling — preparation status (no provisioning)

**Status:** Unavailable service gate retained (`/api/messages/calls` → 501, `CELEME_CALLING_STATUS.available = false`).

## Evaluate (not provision)

| Component | Notes |
|---|---|
| Signaling | Extend CeleMe realtime/outbox; do not reuse payment channels |
| WebRTC | 1:1 then group; separate media plane from chat SSE |
| SFU | Required for group A/V; cost + ops acceptance separate |
| STUN/TURN | Managed TURN likely required for Ghana mobile NATs |
| Notifications | Incoming call push — native contracts later |
| Permissions | Microphone/camera via Permissions-Policy + OS prompts |
| History | Call records as first-class domain (not chat messages) |
| Quality | RTT/packet-loss metrics — post MVP |

**Safety:** No paid SFU/TURN/AI provider spend without owner approval. Do not remove the 501 gate until end-to-end calls work in an isolated lab.
