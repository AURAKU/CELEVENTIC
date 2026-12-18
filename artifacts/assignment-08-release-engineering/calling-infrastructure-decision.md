# CeleMe media infrastructure decision record

Status: recommendation only. No service was purchased. Calls are not operational.

## Options

1. Existing signaling + self-hosted coturn — lowest change for 1:1. Needs ops, TLS, and REST credentials.
2. Managed TURN — less host ops, recurring cost, provider dependency.
3. LiveKit managed — strongest group-calling path, highest provider dependency.
4. LiveKit self-hosted — group calling without SaaS, higher host load.
5. mediasoup or Janus — viable SFUs, more custom work for this codebase.

## Security rules already applied in source

- Browser ICE servers do not receive `CELEME_TURN_CREDENTIAL`.
- Short-lived TURN REST credentials can be minted with `CELEME_TURN_REST_SECRET`.
- Calling remains unavailable unless `CELEME_CALLS_ENABLED=true`.
- Signaling is not a connected call.

## Acceptance still required

Genuine audio/video between two devices on separate networks. Group media requires an SFU. E2EE is not claimed.
