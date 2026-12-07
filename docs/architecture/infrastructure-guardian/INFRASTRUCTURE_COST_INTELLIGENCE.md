# Infrastructure cost intelligence

**Phase:** GUARDIAN-22  
**Code:** `src/lib/infrastructure-guardian/cost-intelligence.ts`

Observations are `MEASURED`, `ESTIMATE`, or `UNOBSERVED`. An unobserved value is not zero and cannot satisfy a budget. `purchaseAuthorized` is always false. Nothing in this module buys, resizes, or provisions.

No revenue, customer count, or infrastructure price is stored here. Those figures stay unobserved until an invoice or a payment record is supplied.

Tracked categories, all currently unobserved: servers, storage, backups, network, databases, email, SMS, video and voice, AI processing, third-party services, and the ratios per active customer, per transaction, per event, and relative to revenue.
