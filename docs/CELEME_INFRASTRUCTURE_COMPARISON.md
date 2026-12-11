# CeleMe infrastructure comparison

Prices are published list prices reviewed in September–November 2026 sources. Re-check the vendor page on the day of purchase. Calling stays disabled. One participant-minute is one person connected for one minute. A two-person call is two participant-minutes per clock minute.

## Self-hosted

| Stack | Fit | What it costs to run | Do not put it on the current host yet |
| --- | --- | --- | --- |
| LiveKit (Apache 2.0) | SFU, same API as LiveKit Cloud. | A VM with a public IP, UDP media ports, TLS, and coturn for relays. A small 1:1 voice node is about 2 vCPU and 4 GB. Video for several rooms wants 4 vCPU and 8 GB, plus bandwidth. | On 11 December 2026 this machine had about 5.3 GiB MemAvailable beside the three running servers. |
| mediasoup | Node SFU library. We would operate rooms, tokens, and scaling. | Same class of VM and TURN. More application code than LiveKit. | Same capacity limit. |
| Janus | Older gateway. Usable. Less aligned with a simple token API. | Same VM and TURN. | Same capacity limit. |

coturn needs a public IP, TCP 443 or 5349, and a UDP range. TURN bandwidth is the surprise bill, often 0.3–1 GB per participant-hour of relayed video. Self-hosted media cost is the VM plus that bandwidth, not a per-minute licence.

## Managed

List rates used for the table: Daily and Twilio about USD 0.004 per participant-minute; Agora HD USD 3.99 per 1,000 minutes; LiveKit Cloud Ship includes 150,000 minutes then USD 0.0005, and data transfer is about USD 0.12/GB after the included allowance. Sources: Daily, Twilio, Agora, and LiveKit pricing pages as summarized on 24 September 2026 and 18 October 2026.

Illustrative media-only cost for a two-person voice-or-HD call, before plan floors, recording, and relay. 1,000 call minutes means 2,000 participant-minutes.

| Call minutes | Participant-minutes | Daily or Twilio at $0.004 | Agora HD at $3.99/1,000 | LiveKit minutes at $0.0005 |
| --- | --- | --- | --- | --- |
| 1,000 | 2,000 | $8 | $8 | $1 plus any transfer |
| 10,000 | 20,000 | $80 | $80 | $10 plus transfer |
| 100,000 | 200,000 | $800 | $800 | $100 plus transfer |
| 1,000,000 | 2,000,000 | $8,000 | $8,000 | $1,000 plus transfer |

LiveKit’s transfer line can exceed the minute line for video. Twilio’s separate TURN service is about $0.40/GB in the US and Europe if used outside the video product. Daily’s TURN override add-on is listed at $500 per month. Recording is extra on every vendor. None of these figures include Ghana egress or a support contract.

Recommendation before any paid account: keep text messaging. If calling is approved, start with LiveKit Cloud’s free Build tier for a two-phone test, or a single self-hosted LiveKit VM that is not this production host. Do not enable the call button until that test passes.
