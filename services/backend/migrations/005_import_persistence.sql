-- Migration 005_import_persistence.sql
-- Idempotent migration to ensure import persistence tables and constraints exist for Product Sprint 2

-- In this codebase the naming used is 'ingest_jobs' and 'ingest_rows'. Create IF NOT EXISTS to be safe.

CREATE TABLE IF NOT EXISTS ingest_jobs (
  id                    UUID              PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id               UUID              REFERENCES users(id) ON DELETE CASCADE,
  account_id            UUID              REFERENCES accounts(id) ON DELETE SET NULL,
  original_filename     TEXT              NOT NULL,
  file_hash             TEXT              NOT NULL,
  vendor                TEXT,
  vendor_mapping_name   TEXT,
  status                TEXT              NOT NULL DEFAULT 'pending',
  total_rows            INT,
  parsed_rows           INT,
  committed_rows        INT,
  error_rows            INT,
  duplicate_rows        INT,
  error_detail          JSONB,
  started_at            TIMESTAMPTZ,
  completed_at          TIMESTAMPTZ,
  created_at            TIMESTAMPTZ       NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ       NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ingest_jobs_user_id    ON ingest_jobs (user_id);
CREATE INDEX IF NOT EXISTS idx_ingest_jobs_status     ON ingest_jobs (status);
CREATE INDEX IF NOT EXISTS idx_ingest_jobs_created_at ON ingest_jobs (created_at DESC);

CREATE TABLE IF NOT EXISTS ingest_rows (
  id                UUID                  PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id            UUID                  NOT NULL REFERENCES ingest_jobs(id) ON DELETE CASCADE,
  row_index         INT                   NOT NULL,
  row_hash          TEXT                  UNIQUE NOT NULL,
  raw_data          JSONB                 NOT NULL,
  normalized_data   JSONB,
  transaction_date  DATE,
  description       TEXT,
  debit             NUMERIC(20,4),
  credit            NUMERIC(20,4),
  balance           NUMERIC(20,4),
  currency          TEXT                  NOT NULL DEFAULT 'INR',
  status            TEXT                  NOT NULL DEFAULT 'staged',
  transaction_id    UUID                  REFERENCES transactions(id) ON DELETE SET NULL,
  created_at        TIMESTAMPTZ           NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ingest_rows_job_id          ON ingest_rows (job_id);
CREATE INDEX IF NOT EXISTS idx_ingest_rows_status          ON ingest_rows (job_id, status);
CREATE INDEX IF NOT EXISTS idx_ingest_rows_row_hash        ON ingest_rows (row_hash);
CREATE INDEX IF NOT EXISTS idx_ingest_rows_transaction_date ON ingest_rows (transaction_date);

-- Ensure transactions, accounts and ledger_entries exist with safe defaults
CREATE TABLE IF NOT EXISTS accounts (
  id UUID PRIMARY KEY,
  user_id UUID,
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
  amount NUMERIC(20,4) NOT NULL,
  currency TEXT NOT NULL,
  reference_id TEXT,
  metadata JSONB
);

CREATE INDEX IF NOT EXISTS idx_ledger_account_posted ON ledger_entries (account_id, posted_at DESC);
CREATE INDEX IF NOT EXISTS idx_ledger_transaction_id ON ledger_entries (transaction_id);

-- Done
