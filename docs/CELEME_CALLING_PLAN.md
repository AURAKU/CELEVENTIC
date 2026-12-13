# CeleMe calling plan

Messaging, threads, read state, media gallery, block, and report routes already exist in the CeleMe message client. This note does not re-audit every one of them as complete.

Calling is not available. `POST /api/messages/calls` returns 501 with `CM4_INFRASTRUCTURE_REQUIRED` for a signed-in user. The conversation screen now shows a disabled control labelled “Calls unavailable” instead of a button that places a call and then fails.

## What a real call needs

- Authenticated signaling so only the two participants (or the group members) can join.
- A STUN server for candidates, and a TURN server for guests on mobile networks that block peer-to-peer UDP.
- A media server or SFU when more than two people, or when a mobile browser cannot sustain a direct connection.
- Call history stored by Celeventic. The media server does not become the address book.
- An incoming-call surface and a missed-call record. Neither exists yet.
- Recovery when a phone locks or changes network.
- Bandwidth on the order of a few hundred kilobits per second for voice, and more than one megabit per second for a stable video call. Exact figures belong to the chosen provider’s trial.

## Recommendation

Keep text messaging on the current API. Do not build a homemade media relay.

A practical provider shape is a hosted SFU (LiveKit, Daily, or an equivalent with a commercial licence) plus a TURN allocation. Celeventic would mint a short-lived token after the existing session check. The 501 route stays until that token path is implemented and a physical phone has completed a call.

Owner decision: choose the SFU and TURN vendor, and a monthly cost ceiling, before any call button is enabled.
