-- Isolated ticket concurrency schema for PostgreSQL 16 acceptance.
-- Does not alter the product SQLite database or any production ledger.

BEGIN;

CREATE TABLE IF NOT EXISTS ticket_pg_offers (
  id               TEXT PRIMARY KEY,
  event_id         TEXT NOT NULL,
  sold_count       INTEGER NOT NULL DEFAULT 0 CHECK (sold_count >= 0),
  max_quantity     INTEGER CHECK (max_quantity IS NULL OR max_quantity >= 0),
  price_minor      INTEGER NOT NULL CHECK (price_minor >= 0),
  currency         TEXT NOT NULL DEFAULT 'GHS',
  status           TEXT NOT NULL DEFAULT 'PAID',
  inventory_state  TEXT NOT NULL DEFAULT 'ON_SALE',
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT ticket_pg_offers_sold_within_capacity
    CHECK (max_quantity IS NULL OR sold_count <= max_quantity)
);

CREATE TABLE IF NOT EXISTS ticket_pg_orders (
  id               TEXT PRIMARY KEY,
  event_id         TEXT NOT NULL,
  ticket_id        TEXT NOT NULL REFERENCES ticket_pg_offers(id),
  buyer_name       TEXT NOT NULL,
  buyer_email      TEXT,
  quantity         INTEGER NOT NULL CHECK (quantity > 0),
  total_minor      INTEGER NOT NULL CHECK (total_minor >= 0),
  currency         TEXT NOT NULL DEFAULT 'GHS',
  status           TEXT NOT NULL DEFAULT 'PENDING'
                   CHECK (status IN ('PENDING', 'PAID', 'CANCELLED', 'EXPIRED', 'REFUNDED')),
  idempotency_key  TEXT UNIQUE,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ticket_pg_orders_ticket_status_idx
  ON ticket_pg_orders (ticket_id, status);
CREATE INDEX IF NOT EXISTS ticket_pg_orders_buyer_ticket_status_idx
  ON ticket_pg_orders (buyer_email, ticket_id, status);

CREATE UNIQUE INDEX IF NOT EXISTS ticket_pg_orders_one_pending_buyer
  ON ticket_pg_orders (ticket_id, buyer_email)
  WHERE status = 'PENDING' AND buyer_email IS NOT NULL;

CREATE TABLE IF NOT EXISTS ticket_pg_payments (
  id               TEXT PRIMARY KEY,
  order_id         TEXT NOT NULL REFERENCES ticket_pg_orders(id),
  reference        TEXT NOT NULL UNIQUE,
  idempotency_key  TEXT NOT NULL UNIQUE,
  amount_minor     INTEGER NOT NULL CHECK (amount_minor >= 0),
  currency         TEXT NOT NULL DEFAULT 'GHS',
  status           TEXT NOT NULL DEFAULT 'PENDING'
                   CHECK (status IN ('PENDING', 'SUCCESSFUL', 'FAILED')),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ticket_pg_credentials (
  id          TEXT PRIMARY KEY,
  order_id    TEXT NOT NULL REFERENCES ticket_pg_orders(id),
  serial      TEXT NOT NULL UNIQUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ticket_pg_credentials_order_idx
  ON ticket_pg_credentials (order_id);

CREATE TABLE IF NOT EXISTS ticket_pg_ledger_sales (
  id          TEXT PRIMARY KEY,
  payment_id  TEXT NOT NULL UNIQUE,
  order_id    TEXT NOT NULL,
  gross_minor INTEGER NOT NULL CHECK (gross_minor >= 0),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ticket_pg_seats (
  id         TEXT PRIMARY KEY,
  layout_id  TEXT NOT NULL,
  label      TEXT NOT NULL,
  status     TEXT NOT NULL DEFAULT 'AVAILABLE'
             CHECK (status IN ('AVAILABLE', 'HELD', 'SOLD', 'BLOCKED')),
  UNIQUE (layout_id, label)
);

CREATE TABLE IF NOT EXISTS ticket_pg_seat_holds (
  id          TEXT PRIMARY KEY,
  layout_id   TEXT NOT NULL,
  seat_id     TEXT NOT NULL REFERENCES ticket_pg_seats(id),
  user_id     TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'HELD'
              CHECK (status IN ('HELD', 'EXPIRED', 'RELEASED', 'CONVERTED')),
  expires_at  TIMESTAMPTZ NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ticket_pg_seat_holds_seat_status_idx
  ON ticket_pg_seat_holds (seat_id, status);

CREATE UNIQUE INDEX IF NOT EXISTS ticket_pg_seat_holds_one_active
  ON ticket_pg_seat_holds (seat_id)
  WHERE status = 'HELD';

COMMIT;
