# Assignment 14 — Commercial defect resolution

**Branch:** `integration/post-hetzner-migration`  
**Authority:** Founder Assignment 14 (P0/P1)  
**Register:** [`COMMERCIAL_DEFECT_REGISTER.md`](./COMMERCIAL_DEFECT_REGISTER.md) · **Rollup:** [`DELIVERABLE_SUMMARY.md`](./DELIVERABLE_SUMMARY.md) · **17-point report:** [`COMPLETION_REPORT.md`](./COMPLETION_REPORT.md)

**Scoped git add (no `git add -A`):** `bash docs/engineering/assignment-14/scoped-stage.sh` → `--apply` when committing.

Statuses follow consolidation standards: `SOURCE VERIFIED` | `BUILD VERIFIED` | `BROWSER VERIFIED` | `DEVICE VERIFIED` | `PRODUCTION VERIFIED`.

Do not close register rows from source changes alone. Each closure requires the verification tier named in the row.

Latest checkpoint: [`ACCEPTANCE_STATUS.md`](./ACCEPTANCE_STATUS.md).  
**HTTPS origin evidence:** [`HTTPS_ORIGIN_EVIDENCE.md`](./HTTPS_ORIGIN_EVIDENCE.md) · **Tailnet HTTP smoke:** [`PREVIEW_TAILNET_HTTP_SMOKE.md`](./PREVIEW_TAILNET_HTTP_SMOKE.md) · **Device matrix:** [`DEVICE_TESTING.md`](./DEVICE_TESTING.md)  
Host-only preview restart helper (isolated runtime, not production): `/home/celeadmin/apps/celeventic-preview-runtime-qAwRHu0suSgRofd1KSHXb/restart-preview-https.sh`  
**Preview rebuild (founder):** [`REBUILD_CHECKLIST.md`](./REBUILD_CHECKLIST.md) — preview on CI artifact `b9deb0d7` / BUILD `UEhbesGLAmVUhR8N_cR18`; STRICT pass 2026-12-22; host compile still blocked when swap > 2048 MiB.

After swap-safe preview rebuild and tailnet env:

```bash
bash docs/engineering/assignment-14/post-rebuild-verify.sh
```

After rebuild, fail closed:

```bash
CELEVENTIC_A14_STRICT=1 CELEVENTIC_EXPECTED_COMMIT="$(git rev-parse HEAD)" \
  CELEVENTIC_PREVIEW_ORIGIN=https://celeventic-dev-01.tailb4e137.ts.net:8443 \
  bash docs/engineering/assignment-14/post-rebuild-verify.sh
```

Pre-rebuild expected failures: [`BASELINE_PRE_REBUILD.md`](./BASELINE_PRE_REBUILD.md).

Scoped commit paths: [`SOURCE_INVENTORY.md`](./SOURCE_INVENTORY.md).

Pre-commit regression (source):

```bash
npm run test:app-url && npm run test:celeventic-guide
npx tsx --test src/services/vendor-os/__tests__/category-match.test.ts \
  src/lib/legal/__tests__/legal-content-renderer.test.ts
```

Suggested commit message (after `scoped-stage.sh --apply`; founder approval only):

```bash
git commit -m "$(cat <<'EOF'
fix(assignment-14): scoped commercial defect corrections (source + verify)

Preview URL/share and HTTPS redirect helpers, marketplace Caterers matching,
vendor Save sign-in, /venues and /qr/scan routes, invitation contrast, legal
CMS links, Guide zh API cards, Assignment 14 register and STRICT verifier.
Does not rebuild preview or change production :3001.
EOF
)"
```