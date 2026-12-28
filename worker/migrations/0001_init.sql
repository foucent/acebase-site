CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  payment_id TEXT UNIQUE NOT NULL,
  product_id TEXT NOT NULL,
  product_name TEXT NOT NULL,
  spec_label TEXT NOT NULL,
  spec_name TEXT NOT NULL,
  base_amount_micro INTEGER NOT NULL,
  amount_micro INTEGER NOT NULL UNIQUE,
  currency TEXT NOT NULL DEFAULT 'USDT',
  network TEXT NOT NULL DEFAULT 'TRON_TRC20',
  address TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'waiting_for_payment',
  txid TEXT UNIQUE,
  received_amount_micro INTEGER,
  confirmations INTEGER NOT NULL DEFAULT 0,
  required_confirmations INTEGER NOT NULL,
  payer_address TEXT,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  detected_at INTEGER,
  confirmed_at INTEGER,
  paid_at INTEGER,
  fulfilled_at INTEGER,
  fulfillment_status TEXT,
  late_payment INTEGER NOT NULL DEFAULT 0,
  admin_note TEXT,
  last_checked_at INTEGER
);

CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_payment_id ON orders(payment_id);
CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at);

CREATE TABLE IF NOT EXISTS chain_transactions (
  txid TEXT PRIMARY KEY,
  order_id TEXT,
  from_address TEXT,
  to_address TEXT,
  contract_address TEXT,
  amount_micro INTEGER,
  block_number INTEGER,
  block_timestamp INTEGER,
  status TEXT,
  raw_json TEXT,
  first_seen_at INTEGER NOT NULL,
  FOREIGN KEY(order_id) REFERENCES orders(id)
);

CREATE INDEX IF NOT EXISTS idx_chain_order ON chain_transactions(order_id);

CREATE TABLE IF NOT EXISTS payment_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id TEXT,
  event TEXT NOT NULL,
  detail TEXT,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_events_order ON payment_events(order_id);
