# Atelier Creative Review — Corrective Action (2026-12-16)

**Creative acceptance:** **false** (withheld)  
**Catalogue-wide publication:** **blocked**  
**Production (`:3001`):** untouched  
**Live payments / destructive migrations:** not performed  
**Git checkpoint:** `87fcafe343624e97f1275d80bd8dcfd698a71aeb`  
**Build identity:** `audhE2iniLkyrJUs4KNfp` (`.next-creative-promote` on `:3000`)  

## Root causes fixed (rendering only)

| Issue | Cause | Fix |
|-------|--------|-----|
| Broken QR in catalogue / exports | `/api/ticketing/studio/qr` required auth → 401 on public preview | Public, rate-limited design-preview QR (fixed non-admission payload) |
| Missing artwork (Gallery Slash, Premiere Strip, Race Lane) | Unsplash seed IDs returned HTTP 404 | Replaced with live Unsplash License URLs; seed HEAD audit test added |
| Export capture timing | Screenshots before media decode | Capture script waits for canvas `img.complete && naturalWidth > 0` |
| Duplicate “guest” evidence | Preview PNG copied as guest evidence | Removed; README blockers left instead of fake guest screenshots |

## Preserved

- Ticketing engineering (locked fields, publishing model, admission security, Studio editor)
- Atelier as **internal review candidate** only
- Existing customer / catalogue designs outside Atelier

## Explicitly not done (awaiting approved compositions)

- No new speculative creative redesign batch
- No catalogue-wide rollout
- Authenticated Studio customization evidence
- Immutable published revisions + test-issued tickets
- Genuine guest-facing issued screenshots
- Valid credential acceptance vs demo QR rejection on the live admission endpoint (unit coverage exists; end-to-end issued path still blocked)

## Next creative work

Wait for individually approved visual compositions. The rendering engine must adapt to those compositions — do not force them into a shared stub layout.  
