# Celeventic ecosystem acceptance manifest

**Purpose:** Executable checklist for authenticated acceptance on **isolated lab** (AWS-4).  
**Accounts:** Synthetic only (`scripts/prepare-synthetic-acceptance-accounts.ts`) — never owner production.  
**Statuses:** Implemented · Tested · Accepted · Deployed must remain distinct.

Unauthenticated HTTP smoke / login redirects are **not** product acceptance.

## Environments

| Env | DB | Money | Flags |
|---|---|---|---|
| Local SQLite | `prisma/dev.db` | Sandbox only | Preview flags local |
| AWS remote lab | PostgreSQL 16 | Sandbox | No prod flags |
| Staging | PG + Redis | Sandbox | Owner gated |
| Production | Hostinger until cutover | Live gated | Phase 10.3 |

## Roles

Customer A/B/C · Merchant · Organizer · Administrator

## Domains & criteria (expected outcomes)

### Authentication & account lifecycle
- [ ] Sign-up / sign-in / sign-out  
- [ ] Session isolation across roles  
- [ ] Password reset path fails closed without email infra claim  

### Unified navigation (UX-1)
- [ ] Home · Discover · Scan · Messages · You continuity  
- [ ] Mobile 390 / tablet 768 / desktop 1280 layouts  

### CeleYou / invitations / RSVP / EventOS
- [ ] Existing flows still load  
- [ ] Public invitation URLs resolve  
- [ ] RSVP respects deadlines  

### Ticketing (TIX-1–4)
- [ ] Typed offers + inventory states  
- [ ] Venue layout publish + seat hold + expiry  
- [ ] Concurrent seat conflict  
- [ ] My Tickets lists owned orders  
- [ ] QR token unchanged after venue ops  
- [ ] Studio opens without minting credentials  

### Admission
- [ ] Scanner states for valid / used / cancelled (existing engine)  
- [ ] No admission from Studio art alone  

### Commerce (COM-1–3)
- [ ] Merchant register + storefront publish  
- [ ] Product + variants + inventory adjust  
- [ ] Media upload/crop/reorder/primary  
- [ ] Shop search + PDP  
- [ ] Save / unsave / `/shop/saved` pagination  
- [ ] Cross-merchant isolation  
- [ ] Checkout CTA remains COM-4 gated  

### CeleMe (CM-1–3)
- [ ] Two/three party messaging  
- [ ] Group per-member read states  
- [ ] Private media authorization  
- [ ] Voice playback  
- [ ] Outbox persist ≠ deliver  
- [ ] CM-4 calling returns gated/401/501 as designed  

### CelePocket (CP-1–4)
- [ ] Memory + tasks + reminders  
- [ ] Local calendar create + conflict + views  
- [ ] Google/Microsoft remain DISCONNECTED  

### CeleWallet sandbox / CelePay readiness
- [ ] Honesty UI — no live money  
- [ ] Phase 10.3 not bypassed  

### Administration / privacy / security
- [ ] Merchant verification not invented  
- [ ] Least privilege admin actions audited where implemented  
- [ ] No auth bypass for acceptance  

### Accessibility / performance
- [ ] 44px targets on primary actions  
- [ ] Paginated lists  
- [ ] Images not unbounded  

## Automated local commands (pre-AWS)

```bash
export DATABASE_URL=file:/tmp/cele-db/dev.db   # or absolute prisma/dev.db
npx tsx --test --test-concurrency=1 \
  src/services/commerce/__tests__/com1-3-acceptance.test.ts \
  src/services/commerce/__tests__/com3-wishlist.test.ts \
  src/services/tickets/__tests__/tix1-4-acceptance.test.ts \
  src/services/celepocket/__tests__/cp4-calendar.test.ts \
  src/services/messages/__tests__/cm-group-read-and-media.test.ts \
  src/services/ecosystem/__tests__/phase1-outbox-and-security.integration.test.ts
npx tsx scripts/verify-sqlite-migration-integrity.ts
```

## Browser evidence rules

- Capture real screenshots only after lab login as synthetic users  
- Label files with role + viewport + timestamp  
- Do not fabricate PASS rows
