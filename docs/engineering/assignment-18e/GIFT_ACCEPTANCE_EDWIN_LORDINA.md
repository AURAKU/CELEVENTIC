# Founder gift acceptance — Edwin & Lordina GHS 20

**Do not auto-charge.** Founder pays personally.

| Item | Value |
|---|---|
| Event | Edwin & Lordina (`edwin-and-lordina`) |
| Campaign | ACTIVE `WEDDING_GIFT` GHS, min **500** pesewas |
| Checkout | https://www.celeventic.com/gift/gft_ovHr27bEyhh69cTog3mD5t2qkmoF |
| Amount | **GH₵ 20.00** = **2000** integer pesewas (custom; chips are 50/100/200/500) |
| Baseline 2026-12-24T23:20Z | 16 rows (15 FAILED @ 334000 pesewas total, 1 PROCESSING GHS 50), **0 SUCCESS**, wallet ledger **0** |
| Founder steps | Open checkout URL → choose **Custom** → enter **20.00 GHS** → complete Paystack; do **not** retry old FAILED rows |

After Paystack success, expect **exactly one** new `event_gift_payments` row `SUCCESS`/`PAID` with `amountMinor=2000` and **one** matching `event_wallet_ledger_entries` credit. Do not retry historical FAILED rows.

Invitation: https://www.celeventic.com/invite/edwin-and-lordina
