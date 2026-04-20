CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255),
  otp_secret VARCHAR(255),
  withdrawal_limit NUMERIC(36, 18) NOT NULL DEFAULT 100000,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE balances (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  asset VARCHAR(16) NOT NULL,
  available NUMERIC(36, 18) NOT NULL DEFAULT 0,
  locked NUMERIC(36, 18) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, asset)
);

CREATE TABLE transactions (
  id UUID PRIMARY KEY,
  entry_group_id UUID NOT NULL,
  operation_id VARCHAR(255) NOT NULL UNIQUE,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  owner_type VARCHAR(16) NOT NULL,
  asset VARCHAR(16) NOT NULL,
  direction VARCHAR(16) NOT NULL,
  bucket VARCHAR(16) NOT NULL,
  type VARCHAR(32) NOT NULL,
  amount NUMERIC(36, 18) NOT NULL,
  reference_id VARCHAR(255),
  external_reference VARCHAR(255),
  metadata JSONB,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX ix_transactions_user_created_at ON transactions(user_id, created_at DESC);
CREATE INDEX ix_transactions_reference_id ON transactions(reference_id);
CREATE INDEX ix_transactions_external_reference ON transactions(external_reference);

CREATE TABLE deposit_addresses (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  asset VARCHAR(16) NOT NULL,
  network VARCHAR(32) NOT NULL,
  address VARCHAR(255) NOT NULL,
  tag VARCHAR(128),
  provider_name VARCHAR(32) NOT NULL DEFAULT 'binance',
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, asset)
);

CREATE TABLE deposits (
  id UUID PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  asset VARCHAR(16) NOT NULL,
  network VARCHAR(32) NOT NULL,
  address VARCHAR(255) NOT NULL,
  tag VARCHAR(128),
  amount NUMERIC(36, 18) NOT NULL,
  status VARCHAR(16) NOT NULL,
  external_id VARCHAR(255) UNIQUE NOT NULL,
  confirmations INTEGER NOT NULL DEFAULT 0,
  raw JSONB,
  credited_entry_group_id UUID,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE withdrawal_requests (
  id UUID PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  asset VARCHAR(16) NOT NULL,
  amount NUMERIC(36, 18) NOT NULL,
  address VARCHAR(255) NOT NULL,
  tag VARCHAR(128),
  status VARCHAR(16) NOT NULL,
  failure_reason TEXT,
  provider_reference VARCHAR(255),
  client_request_id VARCHAR(255) NOT NULL UNIQUE,
  hold_entry_group_id UUID,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE trade_requests (
  id UUID PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  client_request_id VARCHAR(255) NOT NULL,
  from_asset VARCHAR(16) NOT NULL,
  to_asset VARCHAR(16) NOT NULL,
  requested_amount NUMERIC(36, 18) NOT NULL,
  reserved_amount NUMERIC(36, 18) NOT NULL,
  executed_spent_amount NUMERIC(36, 18) NOT NULL DEFAULT 0,
  executed_received_amount NUMERIC(36, 18) NOT NULL DEFAULT 0,
  route VARCHAR(32) NOT NULL,
  status VARCHAR(32) NOT NULL,
  primary_symbol VARCHAR(32) NOT NULL,
  secondary_symbol VARCHAR(32),
  primary_client_order_id VARCHAR(255) NOT NULL UNIQUE,
  secondary_client_order_id VARCHAR(255) UNIQUE,
  primary_order_id VARCHAR(255),
  secondary_order_id VARCHAR(255),
  reserve_entry_group_id UUID,
  release_entry_group_id UUID,
  settlement_entry_group_id UUID,
  failure_reason TEXT,
  metadata JSONB,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, client_request_id)
);

CREATE INDEX ix_trade_requests_status_updated_at ON trade_requests(status, updated_at);
CREATE INDEX ix_withdrawal_requests_status_updated_at ON withdrawal_requests(status, updated_at);

CREATE TABLE balance_snapshots (
  id BIGSERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL,
  asset VARCHAR(16) NOT NULL,
  available NUMERIC(36, 18) NOT NULL,
  locked NUMERIC(36, 18) NOT NULL,
  last_transaction_created_at TIMESTAMP NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, asset, last_transaction_created_at)
);

CREATE TABLE reconciliation_runs (
  id UUID PRIMARY KEY,
  type VARCHAR(32) NOT NULL,
  status VARCHAR(16) NOT NULL,
  started_at TIMESTAMP NOT NULL,
  finished_at TIMESTAMP,
  metadata JSONB,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE reconciliation_issues (
  id UUID PRIMARY KEY,
  issue_type VARCHAR(64) NOT NULL,
  entity_type VARCHAR(32) NOT NULL,
  entity_id VARCHAR(255) NOT NULL,
  severity VARCHAR(16) NOT NULL,
  status VARCHAR(16) NOT NULL,
  details JSONB,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);
