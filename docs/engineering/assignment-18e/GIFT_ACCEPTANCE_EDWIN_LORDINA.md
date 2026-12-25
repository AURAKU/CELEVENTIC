# Founder gift acceptance — Edwin & Lordina GHS 20

**Do not auto-charge.** Founder pays personally. This document is preparation only.

| Item | Value |
|---|---|
| Event | Edwin & Lordina (`edwin-and-lordina`) |
| Campaign | ACTIVE `WEDDING_GIFT` GHS, min **500** pesewas, custom amounts allowed |
| Checkout | https://www.celeventic.com/gift/gft_ovHr27bEyhh69cTog3mD5t2qkmoF |
| Amount | **GH₵ 20.00** = **2000** integer pesewas (custom; chips are 50/100/200/500) |
| Baseline 2026-12-25T00:23Z | 16 rows (15 FAILED @ 334000 pesewas, 1 PROCESSING GHS 50), **0 SUCCESS**, event wallet ledger **0** for `cmwas558e0001lane3izi3id7`. Gift page HTTP 200. No charge started. |
| Paystack | Admin `api_settings.PAYSTACK` isEnabled=1, publicKey set, encryptedKey set, webhook `https://www.celeventic.com/api/payments/webhook`. Production process `CELEVENTIC_PAYMENT_ENV=production`. Secrets are not recorded here. |
| Gift page | HTTP 200 on 2026-12-24 (read-only curl). No live charge was started. |

## Founder confirmation steps

1. Open https://www.celeventic.com/gift/gft_ovHr27bEyhh69cTog3mD5t2qkmoF
2. Choose **Custom** amount and enter **20.00 GHS** (not a 50/100/200/500 chip).
3. Complete Paystack checkout personally. Do **not** retry historical FAILED rows or the leftover PROCESSING GHS 50 row.
4. After Paystack success, confirm **exactly one** new `event_gift_payments` row `SUCCESS`/`PAID` with `amountMinor=2000` and **one** matching `event_wallet_ledger_entries` credit for event `cmwas558e0001lane3izi3id7`.
5. Stop if a second SUCCESS row appears, if the amount is not 2000 pesewas, or if the wallet credit is missing.

Invitation: https://www.celeventic.com/invite/edwin-and-lordina
