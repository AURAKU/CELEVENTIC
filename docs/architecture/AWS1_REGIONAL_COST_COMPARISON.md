# AWS-1 — Regional Cost Comparison & Recommendation

**Date:** 5 December 2026  
**Planning budget ceiling:** **USD 200 / month** (not spending authorization)  
**Instance target:** `t3.xlarge` (4 vCPU, 16 GiB, x86_64) + **200 GB gp3** encrypted  
**Sources:** AWS public On-Demand list prices as of late 2025 / early 2026 planning references; **operators must re-verify in AWS Pricing Calculator before apply**.

> These are **estimates**, not invoices. Spot/Savings Plans not assumed (dev workstation needs predictable start).

## 1. Compute + storage estimate (On-Demand, 730 h/mo if always on)

| Region | t3.xlarge ≈ USD/h | Always-on compute/mo | 200 GB gp3 ≈ USD/mo | **Subtotal always-on** |
|---|---:|---:|---:|---:|
| **eu-west-1 (Ireland)** | ~0.192 | ~140 | ~16–20 | **~156–160** |
| **eu-west-2 (London)** | ~0.198 | ~145 | ~17–21 | **~162–166** |
| **af-south-1 (Cape Town)** | ~0.239 | ~174 | ~22–26 | **~196–200** |

## 2. With weekday auto stop/start (Terraform schedules)

Assume ~**10 h/day × 22 days ≈ 220 h/mo** running:

| Region | Compute @ ~220 h | Disk (always) | Misc (CW, snapshots, IGW, budgets) | **Est. total** |
|---|---:|---:|---:|---:|
| **eu-west-1** | ~42 | ~18 | ~8–15 | **~$70–75** |
| **eu-west-2** | ~44 | ~19 | ~8–15 | **~$70–80** |
| **af-south-1** | ~53 | ~24 | ~10–18 | **~$85–95** |

All three fit under a **$200** ceiling **if schedules stay enabled**. Always-on Cape Town approaches the ceiling before egress/NAT.

## 3. Non-cost factors

| Factor | eu-west-1 | eu-west-2 | af-south-1 |
|---|---|---|---|
| Service breadth | Excellent | Excellent | Good; verify edge services |
| Aligns with current media env example | Nearby (`eu-west-2` in `.env.example`) | Exact match for media default | Requires later media region plan |
| Ghana latency | **Measure** | **Measure** | **Measure** (geo ≠ guaranteed win) |
| Headroom under $200 | Best | Good | Tight if always-on |

## 4. Recommendation

**Provision AWS-1 in `eu-west-1` (Ireland)** unless operator-measured Ghana RTT clearly favors London or Cape Town by a meaningful margin (>15–20 ms sustained) **and** service checklist passes.

Rationale: lowest estimated cost, widest service availability for later ECS/RDS, comfortable margin under USD 200 with schedules, and strong EU peering paths commonly used from West Africa.

**Operator action before apply:** run Pricing Calculator + optional `mtr`/`curl` latency samples from Ghana ISPs; record results next to this file.

## 5. What is excluded from AWS-1 estimate

NAT Gateway, RDS, ElastiCache, CloudFront traffic, MediaConvert, multi-AZ, production accounts — deferred to AWS-2+.
