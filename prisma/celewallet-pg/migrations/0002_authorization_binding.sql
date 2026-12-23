-- Additive transaction-authorization binding. Does not rewrite ledger history.
ALTER TABLE cw_payment_auth_tokens
  ADD COLUMN IF NOT EXISTS fee_minor BIGINT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS payment_source TEXT NOT NULL DEFAULT 'WALLET',
  ADD COLUMN IF NOT EXISTS requested_action TEXT NOT NULL DEFAULT 'INTERNAL_TRANSFER',
  ADD COLUMN IF NOT EXISTS details_hash TEXT;
