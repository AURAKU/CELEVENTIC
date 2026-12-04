-- Phase 10.2A: CeleWallet Authoritative Double-Entry Financial Ledger (PostgreSQL 16)
-- Strictly isolated from legacy EventOS SQLite books.
-- Enforces double-entry balance, immutability, currency & environment isolation,
-- account-specific balance constraints, idempotency, single reversal, maker-checker,
-- payment PIN authorization, risk alerts, and atomic transactional outbox.

BEGIN;

CREATE TABLE IF NOT EXISTS cw_ledger_accounts (
  id                TEXT PRIMARY KEY,
  environment       TEXT NOT NULL CHECK (environment IN ('SANDBOX', 'LIVE')),
  owner_user_id     TEXT,
  owner_org_id      TEXT,
  account_class     TEXT NOT NULL CHECK (account_class IN ('ASSET', 'LIABILITY', 'EQUITY', 'REVENUE', 'EXPENSE')),
  normal_balance    TEXT NOT NULL CHECK (normal_balance IN ('DEBIT', 'CREDIT')),
  account_type      TEXT NOT NULL CHECK (account_type IN (
    'PERSONAL_USER',
    'VERIFIED_MERCHANT',
    'ORGANIZATION',
    'PLATFORM_OPERATIONS',
    'PROVIDER_CLEARING',
    'PROVIDER_SETTLEMENT',
    'CUSTOMER_FUNDS_SAFEGUARDING',
    'REFUND_CLEARING',
    'DISPUTE_HOLD',
    'PLATFORM_FEE_REVENUE',
    'PROVIDER_FEE_EXPENSE',
    'PROMOTIONAL_CREDITS'
  )),
  bucket            TEXT NOT NULL CHECK (bucket IN ('AVAILABLE', 'PENDING', 'RESERVED', 'RESTRICTED', 'SYSTEM')),
  currency          TEXT NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  allow_negative    BOOLEAN NOT NULL DEFAULT FALSE,
  withdrawable      BOOLEAN NOT NULL DEFAULT TRUE,
  status            TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'RESTRICTED', 'FROZEN', 'CLOSED')),
  balance_minor     BIGINT NOT NULL DEFAULT 0,
  version           BIGINT NOT NULL DEFAULT 0,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT cw_accounts_non_negative_spendable CHECK (allow_negative OR balance_minor >= 0),
  CONSTRAINT cw_accounts_promo_not_withdrawable CHECK (account_type <> 'PROMOTIONAL_CREDITS' OR withdrawable = FALSE),
  CONSTRAINT cw_accounts_normal_balance_match CHECK (
    (account_class IN ('ASSET', 'EXPENSE') AND normal_balance = 'DEBIT') OR
    (account_class IN ('LIABILITY', 'EQUITY', 'REVENUE') AND normal_balance = 'CREDIT')
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS cw_accounts_owner_bucket_uniq
  ON cw_ledger_accounts (environment, owner_user_id, account_type, bucket, currency)
  WHERE owner_user_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS cw_accounts_system_bucket_uniq
  ON cw_ledger_accounts (environment, account_type, bucket, currency)
  WHERE owner_user_id IS NULL AND owner_org_id IS NULL;

CREATE INDEX IF NOT EXISTS cw_accounts_owner_idx
  ON cw_ledger_accounts (environment, owner_user_id, currency);

CREATE TABLE IF NOT EXISTS cw_journal_entries (
  id                  TEXT PRIMARY KEY,
  environment         TEXT NOT NULL CHECK (environment IN ('SANDBOX', 'LIVE')),
  idempotency_key     TEXT NOT NULL,
  payload_hash        TEXT NOT NULL,
  currency            TEXT NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  financial_period    TEXT NOT NULL CHECK (financial_period ~ '^[0-9]{4}-[0-9]{2}$'),
  entry_type          TEXT NOT NULL,
  reference           TEXT NOT NULL UNIQUE,
  correlation_id      TEXT NOT NULL,
  actor_user_id       TEXT NOT NULL,
  reverses_entry_id   TEXT REFERENCES cw_journal_entries(id),
  settlement_ref      TEXT,
  description         TEXT NOT NULL,
  audit_evidence_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  posted_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT cw_journal_env_idem_uniq UNIQUE (environment, idempotency_key)
);

-- Database-level guarantee: a posted journal entry can be reversed at most ONCE.
CREATE UNIQUE INDEX IF NOT EXISTS cw_journal_single_reversal_uniq
  ON cw_journal_entries (reverses_entry_id)
  WHERE reverses_entry_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS cw_journal_env_posted_idx
  ON cw_journal_entries (environment, posted_at DESC, id DESC);

CREATE TABLE IF NOT EXISTS cw_journal_lines (
  id                TEXT PRIMARY KEY,
  journal_entry_id  TEXT NOT NULL REFERENCES cw_journal_entries(id),
  account_id        TEXT NOT NULL REFERENCES cw_ledger_accounts(id),
  direction         TEXT NOT NULL CHECK (direction IN ('DEBIT', 'CREDIT')),
  amount_minor      BIGINT NOT NULL CHECK (amount_minor > 0),
  currency          TEXT NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  memo              TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS cw_journal_lines_entry_idx ON cw_journal_lines (journal_entry_id);
CREATE INDEX IF NOT EXISTS cw_journal_lines_account_idx ON cw_journal_lines (account_id, created_at DESC);

-- Immutability enforcement: posted journals and lines can NEVER be updated or deleted.
CREATE OR REPLACE FUNCTION cw_prevent_ledger_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'CW_IMMUTABLE_LEDGER: Posted journal records cannot be modified or deleted. Post a reversal entry instead.'
    USING ERRCODE = '55000';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_cw_journal_entries_immutable ON cw_journal_entries;
CREATE TRIGGER trg_cw_journal_entries_immutable
  BEFORE UPDATE OR DELETE ON cw_journal_entries
  FOR EACH ROW EXECUTE FUNCTION cw_prevent_ledger_mutation();

DROP TRIGGER IF EXISTS trg_cw_journal_lines_immutable ON cw_journal_lines;
CREATE TRIGGER trg_cw_journal_lines_immutable
  BEFORE UPDATE OR DELETE ON cw_journal_lines
  FOR EACH ROW EXECUTE FUNCTION cw_prevent_ledger_mutation();

-- Deferred double-entry constraint trigger enforced at COMMIT time.
CREATE OR REPLACE FUNCTION cw_verify_balanced_journal()
RETURNS TRIGGER AS $$
DECLARE
  v_line_count BIGINT;
  v_debits     BIGINT;
  v_credits    BIGINT;
  v_bad_curr   BIGINT;
  v_bad_env    BIGINT;
BEGIN
  SELECT
    COUNT(*),
    COALESCE(SUM(CASE WHEN l.direction = 'DEBIT' THEN l.amount_minor ELSE 0 END), 0),
    COALESCE(SUM(CASE WHEN l.direction = 'CREDIT' THEN l.amount_minor ELSE 0 END), 0),
    COALESCE(SUM(CASE WHEN l.currency <> NEW.currency OR a.currency <> NEW.currency THEN 1 ELSE 0 END), 0),
    COALESCE(SUM(CASE WHEN a.environment <> NEW.environment THEN 1 ELSE 0 END), 0)
  INTO v_line_count, v_debits, v_credits, v_bad_curr, v_bad_env
  FROM cw_journal_lines l
  JOIN cw_ledger_accounts a ON a.id = l.account_id
  WHERE l.journal_entry_id = NEW.id;

  IF v_line_count < 2 THEN
    RAISE EXCEPTION 'CW_UNBALANCED_JOURNAL: Journal % requires at least 2 lines (found %)', NEW.id, v_line_count
      USING ERRCODE = '23514';
  END IF;

  IF v_bad_curr > 0 THEN
    RAISE EXCEPTION 'CW_CROSS_CURRENCY_FORBIDDEN: Journal % contains mismatched currencies', NEW.id
      USING ERRCODE = '23514';
  END IF;

  IF v_bad_env > 0 THEN
    RAISE EXCEPTION 'CW_CROSS_ENVIRONMENT_FORBIDDEN: Journal % mixes SANDBOX and LIVE accounts', NEW.id
      USING ERRCODE = '23514';
  END IF;

  IF v_debits <> v_credits THEN
    RAISE EXCEPTION 'CW_UNBALANCED_JOURNAL: Journal % debits (%) <> credits (%)', NEW.id, v_debits, v_credits
      USING ERRCODE = '23514';
  END IF;

  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_cw_verify_balanced_journal ON cw_journal_entries;
CREATE CONSTRAINT TRIGGER trg_cw_verify_balanced_journal
  AFTER INSERT ON cw_journal_entries
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION cw_verify_balanced_journal();

-- Authoritative Financial Transactions & Lifecycle State Machine
CREATE TABLE IF NOT EXISTS cw_financial_transactions (
  id                       TEXT PRIMARY KEY,
  environment              TEXT NOT NULL CHECK (environment IN ('SANDBOX', 'LIVE')),
  reference                TEXT NOT NULL UNIQUE,
  idempotency_key          TEXT NOT NULL,
  tx_type                  TEXT NOT NULL CHECK (tx_type IN (
    'INTERNAL_TRANSFER',
    'SANDBOX_CREDIT',
    'BUCKET_RESERVE',
    'BUCKET_RELEASE',
    'PENDING_SETTLEMENT',
    'REVERSAL',
    'REFUND',
    'ADMIN_ADJUSTMENT',
    'EXTERNAL_DEPOSIT',
    'EXTERNAL_WITHDRAWAL',
    'MERCHANT_PAYMENT'
  )),
  status                   TEXT NOT NULL CHECK (status IN (
    'CREATED',
    'AWAITING_AUTHORIZATION',
    'AUTHORIZED',
    'PROCESSING',
    'PENDING_SETTLEMENT',
    'COMPLETED',
    'FAILED',
    'CANCELLED',
    'EXPIRED',
    'REVERSED',
    'REFUNDED',
    'DISPUTED',
    'RESTRICTED',
    'UNKNOWN_OUTCOME'
  )),
  currency                 TEXT NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  principal_minor          BIGINT NOT NULL CHECK (principal_minor > 0),
  platform_fee_minor       BIGINT NOT NULL DEFAULT 0 CHECK (platform_fee_minor >= 0),
  provider_fee_minor       BIGINT NOT NULL DEFAULT 0 CHECK (provider_fee_minor >= 0),
  merchant_fee_minor       BIGINT NOT NULL DEFAULT 0 CHECK (merchant_fee_minor >= 0),
  tax_minor                BIGINT NOT NULL DEFAULT 0 CHECK (tax_minor >= 0),
  fx_fee_minor             BIGINT NOT NULL DEFAULT 0 CHECK (fx_fee_minor >= 0),
  waived_fee_minor         BIGINT NOT NULL DEFAULT 0 CHECK (waived_fee_minor >= 0),
  total_debit_minor        BIGINT NOT NULL CHECK (total_debit_minor > 0),
  recipient_credit_minor   BIGINT NOT NULL CHECK (recipient_credit_minor > 0),
  sender_user_id           TEXT,
  recipient_user_id        TEXT,
  merchant_id              TEXT,
  recipient_display_name   TEXT,
  note                     TEXT,
  journal_entry_id         TEXT REFERENCES cw_journal_entries(id),
  reversal_journal_id      TEXT REFERENCES cw_journal_entries(id),
  correlation_id           TEXT NOT NULL,
  metadata_json            JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at             TIMESTAMPTZ,
  CONSTRAINT cw_tx_env_idem_uniq UNIQUE (environment, idempotency_key)
);

CREATE INDEX IF NOT EXISTS cw_tx_sender_cursor_idx
  ON cw_financial_transactions (environment, sender_user_id, created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS cw_tx_recipient_cursor_idx
  ON cw_financial_transactions (environment, recipient_user_id, created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS cw_tx_status_idx
  ON cw_financial_transactions (environment, status, created_at DESC);

-- Payment PIN credentials (never plaintext; salted scrypt hash + lockout state)
CREATE TABLE IF NOT EXISTS cw_payment_pins (
  user_id             TEXT PRIMARY KEY,
  pin_hash            TEXT NOT NULL,
  failed_attempts     INT NOT NULL DEFAULT 0 CHECK (failed_attempts >= 0),
  locked_until        TIMESTAMPTZ,
  last_verified_at    TIMESTAMPTZ,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Short-lived, single-use, transaction-bound authorization tokens
CREATE TABLE IF NOT EXISTS cw_payment_auth_tokens (
  token_id            TEXT PRIMARY KEY,
  user_id             TEXT NOT NULL,
  purpose             TEXT NOT NULL,
  recipient_user_id   TEXT,
  amount_minor        BIGINT NOT NULL CHECK (amount_minor > 0),
  currency            TEXT NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  token_hash          TEXT NOT NULL UNIQUE,
  session_id          TEXT,
  device_fingerprint  TEXT,
  expires_at          TIMESTAMPTZ NOT NULL,
  consumed_at         TIMESTAMPTZ,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS cw_auth_tokens_user_idx
  ON cw_payment_auth_tokens (user_id, expires_at DESC);

-- Risk Alerts & Explainable Review / Appeal Queue
CREATE TABLE IF NOT EXISTS cw_risk_alerts (
  id                  TEXT PRIMARY KEY,
  environment         TEXT NOT NULL CHECK (environment IN ('SANDBOX', 'LIVE')),
  user_id             TEXT NOT NULL,
  transaction_ref     TEXT,
  decision            TEXT NOT NULL CHECK (decision IN ('ALLOW', 'STEP_UP_REQUIRED', 'MANUAL_REVIEW', 'BLOCK')),
  risk_score          INT NOT NULL CHECK (risk_score >= 0 AND risk_score <= 100),
  reasons_json        JSONB NOT NULL DEFAULT '[]'::jsonb,
  status              TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'APPEALED', 'CLEARED', 'CONFIRMED_BLOCK')),
  reviewed_by_user_id TEXT,
  review_notes        TEXT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS cw_risk_alerts_user_idx ON cw_risk_alerts (environment, user_id, created_at DESC);

-- Maker-Checker Administrative Adjustment Approvals (blocks self-approval at DB level!)
CREATE TABLE IF NOT EXISTS cw_admin_adjustments (
  id                  TEXT PRIMARY KEY,
  environment         TEXT NOT NULL CHECK (environment IN ('SANDBOX', 'LIVE')),
  debit_account_id    TEXT NOT NULL REFERENCES cw_ledger_accounts(id),
  credit_account_id   TEXT NOT NULL REFERENCES cw_ledger_accounts(id),
  currency            TEXT NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  amount_minor        BIGINT NOT NULL CHECK (amount_minor > 0),
  reason              TEXT NOT NULL,
  maker_user_id       TEXT NOT NULL,
  checker_user_id     TEXT,
  status              TEXT NOT NULL DEFAULT 'PENDING_APPROVAL' CHECK (status IN ('PENDING_APPROVAL', 'APPROVED_POSTED', 'REJECTED', 'CANCELLED')),
  journal_entry_id    TEXT REFERENCES cw_journal_entries(id),
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  decided_at          TIMESTAMPTZ,
  CONSTRAINT cw_maker_checker_distinct CHECK (checker_user_id IS NULL OR checker_user_id <> maker_user_id),
  CONSTRAINT cw_adjustment_distinct_accounts CHECK (debit_account_id <> credit_account_id)
);

-- Durable Transactional Outbox & Idempotent Consumer Log
CREATE TABLE IF NOT EXISTS cw_outbox_events (
  stream_seq          BIGSERIAL PRIMARY KEY,
  event_id            TEXT NOT NULL UNIQUE,
  environment         TEXT NOT NULL CHECK (environment IN ('SANDBOX', 'LIVE')),
  event_type          TEXT NOT NULL,
  aggregate_type      TEXT NOT NULL,
  aggregate_id        TEXT NOT NULL,
  idempotency_key     TEXT NOT NULL,
  payload_json        JSONB NOT NULL,
  status              TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'DELIVERED', 'DEAD_LETTER')),
  attempts            INT NOT NULL DEFAULT 0,
  last_error          TEXT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  delivered_at        TIMESTAMPTZ,
  CONSTRAINT cw_outbox_env_idem_uniq UNIQUE (environment, idempotency_key)
);

CREATE INDEX IF NOT EXISTS cw_outbox_replay_idx ON cw_outbox_events (environment, stream_seq ASC);

CREATE TABLE IF NOT EXISTS cw_outbox_consumer_receipts (
  consumer_name       TEXT NOT NULL,
  event_id            TEXT NOT NULL REFERENCES cw_outbox_events(event_id),
  processed_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (consumer_name, event_id)
);

-- Immutable Financial Admin Audit Log
CREATE TABLE IF NOT EXISTS cw_financial_audit_logs (
  id                  TEXT PRIMARY KEY,
  environment         TEXT NOT NULL CHECK (environment IN ('SANDBOX', 'LIVE')),
  actor_user_id       TEXT NOT NULL,
  action              TEXT NOT NULL,
  entity_type         TEXT NOT NULL,
  entity_id           TEXT NOT NULL,
  correlation_id      TEXT NOT NULL,
  details_json        JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_cw_audit_immutable ON cw_financial_audit_logs;
CREATE TRIGGER trg_cw_audit_immutable
  BEFORE UPDATE OR DELETE ON cw_financial_audit_logs
  FOR EACH ROW EXECUTE FUNCTION cw_prevent_ledger_mutation();

COMMIT;
