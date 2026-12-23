# Security and privacy gates

These gates are closed. Opening one requires the evidence in the right-hand column. HEAD `f16ad02c`.

| Gate | Current state | Required before open |
|---|---|---|
| Live CeleWallet and CelePay movement | Flags default false. `regulatedFinancialGate` is true | Licensed PSP, webhook authenticity, KYC/KYB/AML, integer minor units, idempotency tests on the production ledger, owner sign-off |
| Shop checkout | Sandbox only. Production function returns "Sandbox checkout is closed in production." | Same financial gate. Unpaid orders must stay distinct from the ledger |
| CelePalm match and template storage | UI flags default false. No match route | Consent record, encryption, no raw photos in logs, throttle, liveness, measured false accept and false reject rates, deletion. Fail closed. Palm match is not a financial authorization |
| CeleMe calling | HTTP 501 | A real media provider. Do not fake a connected call |
| CeleFind live tracking | Not claimed | Certified positioning. A passive card is not a tracker |
| Biometric admin views | Must not render templates | Role check plus purpose limitation |
| Client-confirmed payment | Not accepted as settlement | Server webhook or an explicit sandbox ledger row |

Shop tests that passed on isolated copies: a buyer cannot fulfill, another merchant cannot fulfill, a second settle does not deduct stock again, a failed settle leaves stock unchanged, and production mode refuses settlement.
