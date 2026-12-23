# Read-only server resource diagnostic

**Captured:** 2026-12-21T11:53Z  
**Host:** `celeventic-dev-01`  
**Action taken:** none. No process stop, no swapoff, no rebuild, no production restart.

## Gate

```
available=10375 MiB (min 8192)
swap_used=3216 MiB (max 2048)
REFUSE
```

RAM is sufficient. The gate fails on **swap used**, which is about **1168 MiB** over the 2048 MiB ceiling.

## Capacity

| Resource | Value |
|---|---|
| CPU | 8 cores, load ~0.20 |
| RAM | 15 GiB total, ~10 GiB available |
| Swap | 8 GiB, **3.1 GiB used** |
| Disk `/` | 301G, 117G free (60% used) |

## Largest swap consumers (read-only)

| Approx swap | PID | Process | Safe to stop? |
|---|---|---|---|
| 945 MiB | 2357513 | `clamd` media scanner | **No** without separate authorization — scanner preservation |
| 357 MiB | 1750468 | `next-server` on **`:3010`** (`celeventic-13a-6971fc1b`) | Only with founder approval; not preview, not production |
| 204 MiB | 3532293 | production `next-server` **`:3001`** | **No** |
| 175 / 160 / 134 MiB | Cursor agent workers | IDE background | Do not stop the active session |
| ~28 MiB | production video worker | Keep | **No** |

Preview `:3000` PID `2691803` is resident but was not among the largest swap users. Leave it running.

Stopping `:3010` alone (~357 MiB) would **not** bring swap from 3216 to ≤2048.

## Safe options (founder-operated)

1. **Preferred:** reclaim swap while RAM is free. Does not stop production or preview.

```bash
sync
sudo swapoff /swapfile && sudo swapon /swapfile
bash /home/celeadmin/apps/celeventic-integration/scripts/check-memory-pressure.sh
```

2. **Optional after (1):** if `:3010` is unused, stop PID `1750468` only after confirming `ss -tlnp | grep 3010`. This is not required if swap reclaim already clears the gate.

3. **Do not:** stop `:3001`, stop `:3000`, stop `clamd`, reboot, raise `CELEVENTIC_MAX_SWAP_USED_MIB`, or set skip-memory flags unless the founder separately authorizes a logged skip.

Rebuild remains blocked until `check-memory-pressure.sh` prints success.

## 2026-12-22 refresh (read-only)

**Captured:** 2026-12-22T11:37Z  
**Action taken:** none. No process stop, no swapoff, no rebuild, no production restart.

```
available=10818 MiB (min 8192)
swap_used=3170 MiB (max 2048)
REFUSE
```

Earlier Assignment 14 notes cited **2752–2756 MiB**. Swap used has stayed near **3.1 GiB** across 2026-12-21/22. RAM available is ~10.8 GiB. Load ~0.4. `vm.swappiness=10`.

### Root cause

This is **not** current RAM exhaustion. Pages were swapped out during earlier high-memory work (builds, scanners, extra Next servers) and have **not** been faulted back in because RAM later became free and swappiness is low. `/proc/swaps` reports **3170 MiB** used. Sum of process `VmSwap` is **~2209 MiB**; `SwapCached` is **~957 MiB** (pages still in swap accounting while also cached). The memory gate uses swap used, so leftover swapped pages keep the gate closed.

Largest identified swap holders (do not stop unless separately authorized):

| Approx swap | PID | Process |
|---|---|---|
| 945 MiB | 2357513 | `clamd` media scanner (RSS only ~52 MiB; signatures swapped out) |
| 351 MiB | 1750468 | leftover lab `next-server` on **`:3010`** (`celeventic-13a-6971fc1b`) |
| 188 MiB | 3532293 | production `next-server` **`:3001`** |
| 173 / 159 / 133 MiB | Cursor agent workers | IDE background |
| Preview `:3000` PID `2691803` | resident | leave running |

Stopping `:3010` alone still would not clear a 3170 → 2048 MiB gate.

### Safe founder remediation (unchanged)

Preferred: reclaim swap while RAM is free. Does not stop production or preview.

```bash
sync
sudo swapoff /swapfile && sudo swapon /swapfile
bash /home/celeadmin/apps/celeventic-integration/scripts/check-memory-pressure.sh
```

Do not kill unidentified processes, disable swap permanently, reboot, raise the 2048 MiB threshold, or bypass the gate.

## 2026-12-22T11:53Z diagnostic (read-only)

**Captured:** 2026-12-22T11:50:45Z idle baseline; 11:51:15–11:52:20Z concurrent host `tsc --noEmit`; 11:52:52Z idle recovery.  
**Host:** `celeventic-dev-01`  
**Action taken:** none. No swapoff, no cache drop, no kill, no reboot, no mutating sudo, no gate bypass, no stop of `:3000` / `:3001` / `clamd`. Not committed.

### Idle capacity (11:52:52Z)

```
free -m
Mem: 15608 total, 4873 used, 4559 free, 6526 buff/cache, 10734 available
Swap: 8191 total, 3175 used, 5016 free
```

| Field | Value |
|---|---|
| MemAvailable | 10992104 kB (~10734 MiB) |
| SwapTotal | 8388604 kB |
| SwapFree | 5136768 kB |
| SwapCached | 970328 kB (~948 MiB) |
| Dirty | 7748 kB |
| AnonPages | 4080116 kB |
| `/proc/swaps` | `/swapfile` file 8388604 used 3251836 (~3175 MiB) priority -2 |
| `vm.swappiness` | 10 |
| Gate | `available=10724 MiB (min 8192) swap_used=3175 MiB (max 2048)` **REFUSE** on swap only |

11:50:45Z baseline was the same pattern: available **10765 MiB**, swap used **3170 MiB**, SwapCached **~957 MiB**, PSI memory avg10 **0.00**.

### Swap-in/out and PSI (idle)

`vmstat 1 5` at idle: first line is since-boot average (`si=111 so=231`); the four 1-second samples were **`si=0 so=0`**.

```
memory some/full avg10=0.00 avg60≈0.02–0.03 avg300=0.00
cpu    some avg10=0.51 avg60=1.08 avg300=0.62
io     some/full avg10=4.76 (disk, not memory)
```

### Classification

Idle host matches **inactive leftover swap**: SwapCached ~948 MiB, si/so 0, MemAvailable ~10.7 GiB, memory PSI avg10 0.00. Sum of process `VmSwap` ~2223 MiB plus SwapCached ~948 MiB accounts for the ~3175 MiB swap used. `clamd` holds **~945 MiB VmSwap** with only **~52 MiB RSS**.

During a concurrent `/tmp/celeventic-ci-modules-d0052156` `npm run typecheck` (`tsc --max-old-space-size=4096`, PID `3099794`, ~3.7–4.1 GiB RSS), MemAvailable fell to **~6.5–7.1 GiB**, gate refused on **RAM and swap**, brief `si` 116 then 36, memory PSI avg10 rose to **0.21**. After `tsc` exited, RAM recovered and si/so returned to 0. Swap used ticked **3170 → 3175 MiB**. That burst was transient host typecheck load, not the standing swap-gate cause.

### Health (still 200 after the typecheck)

| Endpoint | Result |
|---|---|
| `http://127.0.0.1:3000/api/health` | healthy, BUILD `qAwRHu0suSgRofd1KSHXb`, commit `374a01a7d37d` |
| `http://127.0.0.1:3001/api/health` | healthy, BUILD `GeUDPVA1srqOZmr7GsAjB`, commit `998b84157e11` |
| `https://celeventic-dev-01.tailb4e137.ts.net:8443/api/health` | same preview BUILD as `:3000` |
| Lab `:3010` | healthy, BUILD `WbskCiM9RJfLrcyDoHXe5`, commit `6971fc1b464d`, cwd `/home/celeadmin/apps/celeventic-13a-6971fc1b` |

### Named processes (idle, MiB)

| Role | PID | RSS | VmSwap |
|---|---|---|---|
| preview `:3000` | 2691803 | 1037 | 0 |
| production `:3001` | 3532293 | 1561 | 188 |
| lab `:3010` | 1750468 | 570 | 355 |
| `clamd` | 2357513 | 52 | 945 |
| media-scan node | 2357642 | 102 | 17 |
| production video worker | 3532333 | 67 | 28 |
| cursor-agent integration / find-devices / celeventic-dev | 1939449 / 922802 / 285924 | 51 / 54 / 70 | 173 / 159 / 142 |
| docker postgres group | 6 procs | 10 | 11 |
| sandbox pg16 group | 6 procs | 19 | 14 |

`clamd` start `Sun Dec 20 17:01:17 2026`, config `/home/celeadmin/apps/celeventic-scanner/clamd.conf`. Left running.

### Historical OOM

`journalctl -k -b` as `celeadmin` showed no kernel messages (not in `adm`/`systemd-journal`). `dmesg` returned `Operation not permitted`. `/var/log/kern.log` not readable. Historical OOM is **unverified** this pass.

### Safe options (none executed)

1. **Preferred compile path:** GitHub CI artifact, not a host Next build. Host Next builds stay gated.
2. **Founder-only swap reclaim** while RAM is free: `sync && sudo swapoff /swapfile && sudo swapon /swapfile`, then re-run `scripts/check-memory-pressure.sh`. Benefit: can fault leftover swap back into free RAM and clear the 2048 MiB swap ceiling without stopping production/preview. Risk: brief swap-in latency; needs ~3.2 GiB RAM headroom (`MemAvailable` was ~10.7 GiB idle). **Not executed.**
3. Founder-authorized stop of leftover lab `:3010` (~355 MiB swap) would not by itself clear 3175 → 2048.
4. Do **not** stop `:3001`, `:3000`, or `clamd`; do not raise the swap ceiling; do not skip the gate.
