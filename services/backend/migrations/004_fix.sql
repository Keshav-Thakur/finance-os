-- Patch migration 002_fix.sql
-- Ensure base tables from 001_initial_schema exist so 002 can run idempotently.

CREATE TABLE IF NOT EXISTS accounts (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL,
  name TEXT,
  type TEXT,
  currency TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS transactions (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL,
  type TEXT,
  source TEXT,
  occurred_at TIMESTAMPTZ,
  metadata JSONB,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ledger_entries (
  id UUID PRIMARY KEY,
  transaction_id UUID REFERENCES transactions(id),
  account_id UUID REFERENCES accounts(id),
  posted_at TIMESTAMPTZ DEFAULT now(),
  amount NUMERIC(20,8) NOT NULL,
  currency TEXT NOT NULL,
  reference_id TEXT,
  metadata JSONB
);

CREATE TABLE IF NOT EXISTS positions (
  id UUID PRIMARY KEY,
  account_id UUID REFERENCES accounts(id),
  instrument_id UUID,
  quantity NUMERIC(30,10),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS snapshots (
  id UUID PRIMARY KEY,
  user_id UUID,
  created_at TIMESTAMPTZ DEFAULT now(),
  data JSONB,
  provenance JSONB
);

CREATE INDEX IF NOT EXISTS idx_ledger_posted_at ON ledger_entries (posted_at);
