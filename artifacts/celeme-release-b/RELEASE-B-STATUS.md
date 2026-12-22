# CeleMe Release B — preparation status

**Captured at:** 2026-12-18T20:12:39Z  
**Workspace:** `/home/celeadmin/apps/celeventic-integration`  
**Branch:** `integration/post-hetzner-migration`  
**HEAD:** `549ab1fb1a40163fde991fc1ed12164ca6fc334e`  
**Preview:** `:3000` BUILD `je9djNHTy7CCdxEHKfR0Q` (older than HEAD; left running)  
**Production:** `:3001` left undisturbed  

Classifications: **VERIFIED** · **IMPLEMENTED — VERIFICATION PENDING** · **PARTIAL** · **BLOCKED** · **NOT IMPLEMENTED** · **NOT APPLICABLE**

Release B messaging is **not** ready for founder approval. Signed-in two-client browser acceptance on a fresh HEAD build did **not** run.

---

## Measurable results

| Item | Result | Class |
|---|---|---|
| Inbox pagination source | `getInbox` calls `queryInboxThreadPage`; SQL `LIMIT`/`OFFSET`; no `take: 500` in messaging | **IMPLEMENTED — VERIFICATION PENDING** (source + isolated DB tests) |
| Inbox pagination tests | `inbox-pagination.test.ts` **2/2 pass** | Isolated DB |
| Related CeleMe tests | **22/22 pass** | Isolated source + synthetic DB |
| Combined isolated tests | **24/24 pass** | Isolated |
| Calling gate after restore | `CELEME_CALLS_ENABLED="false"`; HEAD capability `available=false`, reason `CM4_INFRASTRUCTURE_REQUIRED` | **VERIFIED** in source/eval |
| Genuine media transmission | Not verified | **NOT IMPLEMENTED** |
| Signed-in two-client browser acceptance on fresh HEAD build | Did not run | **BLOCKED** |
| Memory gate | `available=12191 MiB (min 8192) swap_used=2201 MiB (max 2048)` · `REFUSE: swap used 2201 MiB is above 2048 MiB` · exit 1 | **BLOCKED** |
| Fresh HEAD BUILD | Not produced; gate refused; no Next build attempted | **BLOCKED** |
| Production deploy / GitHub push / commit | Not done | **NOT APPLICABLE** |

---

## Pagination

Assignment 08 SQL latest-thread paging is still in the working tree:

- `src/services/messages/inbox-query.ts` (untracked)
- `src/services/messages/message.service.ts` `getInbox` uses `queryInboxThreadPage`
- `GET /api/messages` pages through `messageService.getInbox`

`inbox-pagination.test.ts` proved:

1. After 24 older threads plus a 520-message flood, inbox total stays 24 and both pages of 12 remain visible.
2. Search returns only conversations the actor belongs to.

The running preview BUILD does **not** contain `queryInboxThreadPage`.

---

## Calling gate

Founder instruction: keep calling disabled until genuine media transmission is verified. TURN source helpers are not media acceptance.

Inspection found integration `.env` had `CELEME_CALLS_ENABLED="true"` while STUN/TURN/SFU URLs were empty and no TURN REST secret was present. HEAD `getCeleMeCallCapability` would then report `available=true` / `READY_FOR_ONE_TO_ONE_DEVICE_ACCEPTANCE` with zero ICE servers. That is signaling enablement without media proof.

This pass restored the integration flag to `CELEME_CALLS_ENABLED="false"`. Re-evaluation:

- `available=false`
- `oneToOneAvailable=false`
- `reason=CM4_INFRASTRUCTURE_REQUIRED`
- `iceServerCount=0`
- `e2eeClaimed=false`

Running preview still denies the microphone (`microphone=()`). Unauthenticated preview `GET/POST /api/messages/calls` → 401. Production `/api/messages/calls` → 404. Production `.env` has 0 `CELEME_` keys. Preview and production were not restarted.

Synthetic call tests still record invite/accept/signal/hangup with `mediaConnected: false`. Signaling is not a connected call.

---

## Two-client acceptance

**BLOCKED.** A fresh HEAD build is not running. Preview BUILD `je9djNHTy7CCdxEHKfR0Q` predates HEAD SQL paging. Memory gate refused a new Next build:

```
[memory-pressure] available=12191 MiB (min 8192) swap_used=2201 MiB (max 2048)
[memory-pressure] REFUSE: swap used 2201 MiB is above 2048 MiB
```

No compile was attempted after the refuse. Isolated unit/integration tests ran instead. Older-preview unauthenticated probes are inspection only, not Release B acceptance.

---

## Evidence files

- `memory-gate.txt`
- `pagination-source.txt`
- `test-results.txt`
- `call-gate.txt`
- `call-capability-runtime.json`
- `unauth-probes.txt`
- `preflight.txt`
- `two-client-blocked.txt`
- `status.json`

---

## Founder actions

1. Wait until `bash scripts/check-memory-pressure.sh` exits 0 (`swap_used` ≤ 2048 MiB and available RAM ≥ 8192 MiB), then authorize a HEAD preview rebuild that does not interrupt `:3000` until the new BUILD is ready, and never touches `:3001` without separate authorization.
2. After that HEAD preview is running, run signed-in two-client messaging acceptance. Do not approve Release B before that evidence.
3. Keep `CELEME_CALLS_ENABLED` false until genuine two-device media transmission is verified. Do not enable calling from TURN configuration alone.
4. Leave production unchanged. No GitHub push until separately authorized.
