-- finance-os initial schema migration

CREATE TABLE accounts (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL,
  name TEXT,
  type TEXT,
  currency TEXT,
  created_at TIMESTAMP DEFAULT now()
);

CREATE TABLE transactions (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL,
  type TEXT,
  source TEXT,
  occurred_at TIMESTAMP,
  metadata JSONB,
  created_at TIMESTAMP DEFAULT now()
);

CREATE TABLE ledger_entries (
  id UUID PRIMARY KEY,
  transaction_id UUID REFERENCES transactions(id),
  account_id UUID REFERENCES accounts(id),
  posted_at TIMESTAMP DEFAULT now(),
  amount NUMERIC(20,8) NOT NULL,
  currency TEXT NOT NULL,
  reference_id TEXT,
  metadata JSONB
);

CREATE TABLE positions (
  id UUID PRIMARY KEY,
  account_id UUID REFERENCES accounts(id),
  instrument_id UUID,
  quantity NUMERIC(30,10),
  updated_at TIMESTAMP DEFAULT now()
);

CREATE TABLE snapshots (
  id UUID PRIMARY KEY,
  user_id UUID,
  created_at TIMESTAMP DEFAULT now(),
  data JSONB,
  provenance JSONB
);

CREATE INDEX idx_ledger_posted_at ON ledger_entries (posted_at);
