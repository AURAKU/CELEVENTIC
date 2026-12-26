# Celeventic — Global Search Visibility, SEO, AEO, GEO & Organic Growth

**Workspace:** `/home/celeadmin/apps/celeventic-integration-intelligence` · branch `feature/intelligent-super-app`  
**Canonical origin:** `https://www.celeventic.com`  
**Report date:** 2026-12-24  
**Honesty:** No guaranteed rankings, fabricated volumes, or live analytics without credentials.

---

## Executive summary

| Area | Status |
|------|--------|
| Homepage search identity (title, description, H1) | **IMPLEMENTED — VERIFICATION PENDING** |
| Centralized metadata helper + canonicals + OG | **IMPLEMENTED — VERIFICATION PENDING** |
| `robots.txt` / `sitemap.xml` expansion | **IMPLEMENTED — VERIFICATION PENDING** |
| JSON-LD (Organization, WebSite, WebPage, Event, SoftwareApplication) | **IMPLEMENTED — VERIFICATION PENDING** |
| Corporate identity (About, leadership, press, founder JSON-LD) | **IMPLEMENTED — VERIFICATION PENDING** |
| Private route `noindex` (dashboard, admin) | **IMPLEMENTED — VERIFICATION PENDING** |
| Public product landings `/products/*` | **IMPLEMENTED — VERIFICATION PENDING** |
| Keyword → URL mapping (this doc) | **IMPLEMENTED — VERIFICATION PENDING** |
| Admin Growth Intelligence `/admin/growth` | **IMPLEMENTED — VERIFICATION PENDING** |
| Unit tests `npm run test:seo` | **VERIFIED** (20 tests, 0 failures) |
| Google Search Console API | **BLOCKED** — env not configured |
| Google Analytics 4 reporting API | **BLOCKED** — env not configured |
| Bing Webmaster API | **BLOCKED** — env not configured |
| Google Merchant Center live feed | **BLOCKED** — feed builder prepared only |
| Google Business Profile API | **BLOCKED** — env not configured |
| Live production deploy of SEO package | **BLOCKED** — founder authorization; `:3000`/`:3001` untouched |
| Browser verification EN/FR/zh on all landings | **NOT IMPLEMENTED** (pending manual pass) |

---

## 1. Audit (pre-change baseline)

### Existing (before this assignment)

- Root `metadata` in `src/app/layout.tsx` with `metadataBase` and generic tagline.
- Per-page metadata on some routes (`/guide`, `/legal/*`, `/digital-cards`, share metadata for invites/CeleYou).
- `src/app/robots.ts` and `src/app/sitemap.ts` with a **short** static path list; `/auth/*` disallowed but **was** listed in sitemap (fixed).
- **No** `application/ld+json` in repo.
- **No** centralized SEO helper.
- Public event mini-sites `/e/[slug]` SSR with OG; ticket sales `/events/[slug]` client-only (metadata gap).
- Invite and token routes largely `noindex` already.

### Analytics / search env (`.env.example`)

| Credential | Present in example | Live values |
|------------|-------------------|-------------|
| `NEXT_PUBLIC_GA_MEASUREMENT_ID` | Added (commented) | **Missing** |
| `GA_MEASUREMENT_API_SECRET` | Added (commented) | **Missing** |
| `GOOGLE_SEARCH_CONSOLE_*` | Added (commented) | **Missing** |
| `BING_*` | Added (commented) | **Missing** |
| `GOOGLE_MERCHANT_CENTER_*` | Added (commented) | **Missing** |
| `GOOGLE_BUSINESS_PROFILE_*` | Added (commented) | **Missing** |
| `GOOGLE_MAPS_API_KEY` | Yes | Operator-provided |
| `POSTHOG_KEY` / `SENTRY_DSN` | Yes | Operator-provided |
| `GOOGLE_CLIENT_ID` | OAuth only — not GSC | N/A |

---

## 2. Homepage search identity (founder)

| Field | Value |
|-------|--------|
| Website name | Celeventic |
| SEO title | `Celeventic – Digital Invitations, Ticketing & Event Management` |
| Meta description | `Create stunning digital invitations, sell event tickets, manage RSVPs, seating and smart QR entry. Discover event services and celebrate with Celeventic.` |
| H1 (EN) | `Every Event. Every Celebration. One Intelligent Platform.` |

**Implementation:** `src/app/page.tsx`, `src/lib/seo/constants.ts`, `src/components/landing/hero.tsx`, i18n `landing.hero_h1_*` (EN/FR/zh).

**Status:** **IMPLEMENTED — VERIFICATION PENDING** (browser + live HTML check).

---

## 3. Service landing architecture (authoritative routes — no thin duplicates)

| Intent cluster | Canonical URL | Notes |
|----------------|---------------|--------|
| Digital invitations | `/invitations` | Full landing + packages |
| Invitation templates / Studio | `/invitations/catalogue`, `/templates`, `/experience` | Catalogue filters by event type |
| Wedding invitations | `/invitations/catalogue?eventType=WEDDING` | Filter on real catalogue |
| Funeral / memorial invitations | `/invitations/catalogue?eventType=FUNERAL` | Funeral module in product |
| Birthday | `/invitations/catalogue?eventType=BIRTHDAY` | |
| Corporate / conference | `/invitations/catalogue?eventType=CORPORATE_EVENT` | |
| Graduation / school | `/invitations/catalogue?eventType=SCHOOL_EVENT` | |
| Engagement / private | `/invitations/catalogue?eventType=PRIVATE_EVENT` | |
| Traditional / Ghanaian styles | `/invitations/catalogue` + inspiration filters | No separate doorway URL |
| Event management (EventOS) | `/products/eventos` + `/auth/register?intent=host` | |
| Ticketing & ticket design | `/tickets/catalogue` | Public catalogue |
| Registration / RSVP | `/invitations` (RSVP on invite links) | Private invite `noindex` |
| Discovery | `/discover` | Live public events only |
| Guest list | Dashboard (auth) | **noindex** |
| Seating | Dashboard + guest token routes | Token routes **noindex** |
| QR admission | `/products/eventos` + Guide | Ops in dashboard |
| Vendors / venues | `/marketplace`, `/celemarket` | `/venues` → marketplace alias |
| Photo sharing / Memory Vault | `/products/memory-vault` | Private albums **noindex** |
| Digital / NFC cards (CeleYou) | `/digital-cards`, `/celeyou/shop` | |
| Pricing | `/pricing` | |
| Help / AEO | `/guide`, `/legal/faq`, `/legal/about`, `/legal/contact` | |

**Status:** **IMPLEMENTED — VERIFICATION PENDING** for metadata enrichment; **VERIFIED** route reuse policy.

---

## 4. Keyword mapping (EN / FR — no volume claims)

Commercial-intent clusters map to **one URL** each. Search volume and rank estimates are **not** included (no data source connected).

| EN cluster | FR cluster | URL |
|------------|------------|-----|
| digital invitations | invitations numériques | `/invitations` |
| wedding invitations online | invitations mariage en ligne | `/invitations/catalogue?eventType=WEDDING` |
| funeral invitation card | faire-part obsèques | `/invitations/catalogue?eventType=FUNERAL` |
| birthday invitation maker | créateur invitation anniversaire | `/invitations/catalogue?eventType=BIRTHDAY` |
| event ticketing platform | billetterie événementielle | `/tickets/catalogue` |
| sell event tickets | vendre des billets | `/tickets/catalogue` |
| RSVP management | gestion RSVP | `/invitations` |
| seating chart wedding | plan de table mariage | `/products/eventos` |
| QR code event entry | entrée événement QR | `/products/eventos` |
| event vendor marketplace | prestataires événementiels | `/marketplace` |
| NFC business card | carte visite NFC | `/digital-cards` |
| CeleYou digital card | carte digitale CeleYou | `/products/celeyou` |
| event commerce | commerce événementiel | `/celemarket` |
| event discovery | découvrir événements | `/discover` |

---

## 5–7. Event categories, ecosystem pages, landing quality

- **Event categories on homepage** link to catalogue filters (real templates). **IMPLEMENTED — VERIFICATION PENDING**
- **Ecosystem pages:** `/products` hub + `/products/{celeyou,celemarket,celepay,celeme,celepocket,celefind,celepalm,eventos,studio,memory-vault}` with honest notes (CelePalm, CeleFind, CelePay sandbox). **IMPLEMENTED — VERIFICATION PENDING**
- Landings include H1, capabilities, FAQ where applicable, internal links, real CTAs. No fabricated testimonials or stats.

---

## 8. Technical SEO

| Item | Status |
|------|--------|
| `src/lib/seo/metadata.ts` — `buildPublicPageMetadata` | **IMPLEMENTED — VERIFICATION PENDING** |
| Absolute canonicals via `metadataBase` + `alternates.canonical` | **IMPLEMENTED — VERIFICATION PENDING** |
| `hreflang` alternates (en, fr, zh-CN, x-default) | **PARTIAL** — same URL until locale path strategy exists |
| SSR indexable public pages | **PARTIAL** — `/events/[slug]` ticket sales remains client-only |
| Sitemap `lastmod` | **IMPLEMENTED — VERIFICATION PENDING** |
| Robots host `www.celeventic.com` | **IMPLEMENTED — VERIFICATION PENDING** |
| Image alt on key public pages | **PARTIAL** — inherited from components |
| 301 duplicates | **VERIFIED** `/venues` → marketplace |

---

## 9. JSON-LD

| Schema | Where | Status |
|--------|-------|--------|
| Organization | `/`, `/legal/about` | **IMPLEMENTED — VERIFICATION PENDING** (parent `legalName` / `parentOrganization` only when `legalRelationshipConfirmed`) |
| WebSite | `/` | **IMPLEMENTED — VERIFICATION PENDING** |
| WebPage | `/`, products, `/legal/*` corporate | **IMPLEMENTED — VERIFICATION PENDING** |
| Person | `/legal/leadership/[slug]` | **IMPLEMENTED — VERIFICATION PENDING** (`jobTitle` only when `founderAppointmentsConfirmed`; no private fields) |
| ProfilePage | `/legal/leadership/[slug]` | **IMPLEMENTED — VERIFICATION PENDING** |
| BreadcrumbList | `/products/*` | **IMPLEMENTED — VERIFICATION PENDING** |
| SoftwareApplication | `/products/*` | **IMPLEMENTED — VERIFICATION PENDING** |
| Event | `/e/[slug]` from DB fields | **IMPLEMENTED — VERIFICATION PENDING** |
| Product/Offer (ecommerce) | Not emitted without stable public SKU pages | **NOT IMPLEMENTED** |
| Review / AggregateRating | — | **NOT APPLICABLE** (explicitly forbidden) |

---

## 10. Privacy indexing

- Dashboard + admin layouts: `PRIVATE_WORKSPACE_METADATA` (**IMPLEMENTED — VERIFICATION PENDING**).
- Robots disallow: invite, pay, gift, memory, palm, admission, tokens, checkout, dev.
- Sitemap: public marketing/guide/legal/commerce only.

---

## 11–14. Public events, Merchant, About, Local

| Item | Status |
|------|--------|
| Event schema from public fields | **IMPLEMENTED — VERIFICATION PENDING** on `/e/[slug]` |
| Merchant Center XML builder | **IMPLEMENTED — VERIFICATION PENDING** (`src/lib/seo/merchant-feed.ts`) |
| Live Merchant feed | **BLOCKED** |
| About/contact official copy | **IMPLEMENTED — VERIFICATION PENDING** (`/legal/about` + `.data/corporate-identity.json`) |
| Leadership / founder | **IMPLEMENTED — VERIFICATION PENDING** (`/legal/leadership`, `/legal/leadership/owuraku-afari`) |
| Press / media kit | **IMPLEMENTED — VERIFICATION PENDING** (`/legal/press`) |
| Admin corporate identity | **IMPLEMENTED — VERIFICATION PENDING** (`/admin/corporate-identity` — copy, uploads, links, SUPER_ADMIN flags) |
| Footer parent attribution | **IMPLEMENTED — VERIFICATION PENDING** (independent line until `legalRelationshipConfirmed`; SUPER_ADMIN only) |
| Ghana/Accra local SEO | **PARTIAL** — contact hours in CMS; no fake office pages |
| GBP integration | **BLOCKED** (prepared env only) |

---

## 15. Social OG

Homepage, products, invitations, discover, tickets catalogue, digital-cards, pricing, experience, marketplace, celemarket, guide, `/e/[slug]` (dynamic OG image). **IMPLEMENTED — VERIFICATION PENDING**

---

## 16–18. Admin Growth Intelligence & CelePocket

- **`/admin/growth`** — integration status, homepage metadata preview, in-repo metadata audit. **IMPLEMENTED — VERIFICATION PENDING**
- **`GET /api/admin/growth`** — admin-only JSON; no secrets. **IMPLEMENTED — VERIFICATION PENDING**
- CelePocket insights: metadata audit findings from `auditAppRouteMetadata()` (real repo scan). **IMPLEMENTED — VERIFICATION PENDING**
- No auto-publish of URL changes on security routes. **VERIFIED** by scope.

---

## 19–20. Guides & conversion

- Guide catalog unchanged in scope (no mass AI articles). **NOT APPLICABLE** for new articles this pass.
- CTAs point to `/invitations/create/start`, `/auth/register`, `/discover`, `/celemarket`, `/celeyou/shop`, `/digital-cards`. **VERIFIED** on product pages.

---

## Tests

```bash
npm run test:seo
```

**VERIFIED:** `npm run test:seo` — 20 tests, 0 failures (metadata, sitemap incl. corporate routes, robots/sitemap source, JSON-LD honesty, corporate identity gates, dashboard `noindex`).

---

## 21. Corporate identity, founder recognition & brand authority

| Item | Status |
|------|--------|
| Single source of truth `.data/corporate-identity.json` | **IMPLEMENTED — VERIFICATION PENDING** |
| Public About `/legal/about` (mission, vision, services, background) | **IMPLEMENTED — VERIFICATION PENDING** |
| Leadership hub `/legal/leadership` + founder `/legal/leadership/owuraku-afari` | **IMPLEMENTED — VERIFICATION PENDING** |
| Press kit `/legal/press` | **IMPLEMENTED — VERIFICATION PENDING** |
| Upload-first portraits & press logos (`POST /api/admin/corporate-identity`) | **IMPLEMENTED — VERIFICATION PENDING** |
| `legalRelationshipConfirmed` / `founderAppointmentsConfirmed` (SUPER_ADMIN) | **IMPLEMENTED — VERIFICATION PENDING** |
| JSON-LD Organization / Person / ProfilePage gated on flags | **IMPLEMENTED — VERIFICATION PENDING** |
| EN / FR / zh copy (`corporate.*`, `footer.independent_product`) | **IMPLEMENTED — VERIFICATION PENDING** |
| Founder professional portrait in production | **PARTIAL** — upload via admin; browser verification pending |
| Formal legal evidence on file for confirmation flags | **BLOCKED** — founder / legal review |
| Knowledge Panel / AI Overview / ranking claims | **NOT APPLICABLE** (explicitly forbidden) |

**Honesty:** Celeventic remains the customer brand. Aura Group Innovative (AGI) is **proposed** until `legalRelationshipConfirmed`. Owuraku Afari titles are **proposed** until `founderAppointmentsConfirmed`. No fabricated `sameAs`, awards, or private PII in schema.

---

## Shipped files (primary)

- `src/lib/seo/*` — constants, metadata, json-ld, sitemap paths, growth integrations, merchant feed, product defs, audit
- `src/lib/corporate-identity/*` — file-backed identity, public honesty gates, admin service
- `src/app/legal/{about,leadership,press}/**` — corporate public pages
- `src/app/admin/corporate-identity/**` — admin UI
- `src/app/api/admin/corporate-identity/route.ts`, `src/app/api/corporate-identity/public/route.ts`
- `src/app/products/**` — ecosystem landings
- `src/app/admin/growth/**` — admin UI
- `src/app/api/admin/growth/route.ts`
- Updated: `layout.tsx`, `page.tsx`, `robots.ts`, `sitemap.ts`, hero i18n, key public `page.tsx` metadata, `dashboard/layout.tsx`, `admin/layout.tsx`, `.env.example`

---

## Blockers (founder action)

1. Provide **GSC** and **GA4** credentials in production env (placeholders documented).
2. **Merchant Center** account + service account before claiming live product feed.
3. **Authorized deploy** to `www.celeventic.com` when payment/sqlite repair window allows.
4. Browser verification pass EN/FR/zh on homepage and top landings.

---

## Mirror to `celeventic-integration`

**NOT APPLICABLE** this pass — product routes (`/products`, `/admin/growth`, SEO lib) are not mirrored; integration worktree unchanged to avoid scope creep. Small mirror optional later for `robots.ts`/`sitemap.ts` only when merging branches.