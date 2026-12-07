# Edge network and application protection

**Phase:** GUARDIAN-19  
**Live DNS:** unchanged. **Live certificates:** unchanged.  
**Cloudflare plan limits and prices:** UNVERIFIED. No tier is recommended for purchase.

Cloudflare, or another edge, may later provide DNS, CDN, DDoS mitigation, WAF, rate limits, bot controls, TLS, and origin lockdown. None of those are enabled by this change.

## Cache policy

| Surface | Cache |
|---|---|
| Public landing pages | Eligible only after an explicit rule |
| Public CeleYou profiles | Eligible only for fields that are already public, and not for private card data |
| Public event pages | Eligible only for public content |
| Static assets with fingerprinted names | Eligible |
| Authenticated dashboards | Do not cache |
| Ticketing operations | Do not cache |
| QR admission | Do not cache |
| Payment endpoints and webhooks | Do not cache. Webhook signatures stay application-checked |
| Private messaging | Do not cache |
| Customer media that is not public | Do not cache |
| Biometric verification | Do not cache |

Origin bypass protection is a design requirement for the future edge, not a control that was configured here. Application authorization remains in the application.
