-- =============================================================================
-- finance-os migration 002: enhanced schema
-- Adds: users, user_sessions, instruments, instrument_prices, mutual_fund_nav,
--       exchange_rates, categories, merchants, ingest_jobs, ingest_rows,
--       account_balances, salary_events, budget_periods, budget_lines,
--       tags, transaction_tags, net_worth_snapshots
-- Alters: accounts, transactions, ledger_entries, positions, snapshots
--         to add FKs, audit columns, missing constraints, and indexes.
-- =============================================================================

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- =============================================================================
-- ENUMS
-- =============================================================================

DO $$ BEGIN
  CREATE TYPE asset_class_enum AS ENUM (
    'EQUITY', 'DEBT', 'HYBRID', 'COMMODITY',
    'REAL_ESTATE', 'CASH', 'CRYPTO', 'OTHER'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE asset_sub_class_enum AS ENUM (
    'STOCK', 'ETF', 'MUTUALFUND', 'BOND',
    'GOLD_ETF', 'REIT', 'LIQUID_FUND', 'ARBITRAGE_FUND',
    'INDEX_FUND', 'ELSS', 'NPS', 'PPF', 'FD', 'RD',
    'SOVEREIGN_GOLD_BOND', 'OTHER'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE account_type_enum AS ENUM (
    'savings', 'salary', 'current', 'fd', 'rd',
    'nre', 'nro', 'ppf', 'epf', 'nps',
    'demat', 'mf_folio', 'credit', 'loan', 'other'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE ingest_status_enum AS ENUM (
    'pending', 'parsing', 'normalizing',
    'awaiting_review', 'committing', 'done', 'failed', 'aborted'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE ingest_row_status_enum AS ENUM (
    'staged', 'ready', 'committed', 'duplicate', 'error', 'excluded'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- =============================================================================
-- NEW TABLE: users
-- =============================================================================

CREATE TABLE IF NOT EXISTS users (
  id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  email             TEXT        UNIQUE NOT NULL,
  password_hash     TEXT        NOT NULL,
  display_name      TEXT,
  base_currency     TEXT        NOT NULL DEFAULT 'INR',
  locale            TEXT        NOT NULL DEFAULT 'en-IN',
  timezone          TEXT        NOT NULL DEFAULT 'Asia/Kolkata',
  totp_secret       TEXT,                               -- TOTP 2FA secret (encrypted at app layer)
  totp_enabled      BOOLEAN     NOT NULL DEFAULT FALSE,
  role              TEXT        NOT NULL DEFAULT 'owner'
                    CHECK (role IN ('owner', 'viewer')),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at        TIMESTAMPTZ                         -- soft delete
);

CREATE INDEX IF NOT EXISTS idx_users_email       ON users (email);
CREATE INDEX IF NOT EXISTS idx_users_deleted_at  ON users (deleted_at) WHERE deleted_at IS NOT NULL;

-- =============================================================================
-- NEW TABLE: user_sessions (refresh tokens + device tracking)
-- =============================================================================

CREATE TABLE IF NOT EXISTS user_sessions (
  id                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  refresh_token_hash  TEXT        UNIQUE NOT NULL,      -- SHA-256 of opaque refresh token
  device_name         TEXT,
  user_agent          TEXT,
  ip_address          INET,
  last_active_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at          TIMESTAMPTZ NOT NULL,
  revoked_at          TIMESTAMPTZ,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_user_sessions_user_id    ON user_sessions (user_id);
CREATE INDEX IF NOT EXISTS idx_user_sessions_expires_at ON user_sessions (expires_at);
CREATE INDEX IF NOT EXISTS idx_user_sessions_revoked_at ON user_sessions (revoked_at) WHERE revoked_at IS NOT NULL;

-- =============================================================================
-- ALTER TABLE: accounts — add FK, audit columns, type, soft delete
-- =============================================================================

ALTER TABLE accounts
  ADD COLUMN IF NOT EXISTS institution          TEXT,
  ADD COLUMN IF NOT EXISTS account_number_last4 TEXT,
  ADD COLUMN IF NOT EXISTS account_type         account_type_enum,
  ADD COLUMN IF NOT EXISTS is_excluded          BOOLEAN     NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS sync_status          TEXT        DEFAULT 'manual'
                                                  CHECK (sync_status IN ('manual','syncing','ok','error')),
  ADD COLUMN IF NOT EXISTS notes                TEXT,
  ADD COLUMN IF NOT EXISTS updated_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS deleted_at           TIMESTAMPTZ;

-- Migrate TEXT type to enum where possible (best-effort, no crash on unknown values)
-- (actual conversion to account_type_enum left to app layer for safety)

-- Add FK from accounts.user_id to users (safe only if users table is populated first)
-- NOTE: run this only after seeding the first user:
-- ALTER TABLE accounts ADD CONSTRAINT fk_accounts_user
--   FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_accounts_user_id    ON accounts (user_id);
CREATE INDEX IF NOT EXISTS idx_accounts_type       ON accounts (account_type);
CREATE INDEX IF NOT EXISTS idx_accounts_deleted_at ON accounts (deleted_at) WHERE deleted_at IS NOT NULL;

-- =============================================================================
-- ALTER TABLE: transactions — add critical missing columns
-- =============================================================================

ALTER TABLE transactions
  ADD COLUMN IF NOT EXISTS account_id      UUID        REFERENCES accounts(id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS amount          NUMERIC(20,4),
  ADD COLUMN IF NOT EXISTS currency        TEXT        NOT NULL DEFAULT 'INR',
  ADD COLUMN IF NOT EXISTS inr_equivalent  NUMERIC(20,4),   -- amount in INR at transaction date
  ADD COLUMN IF NOT EXISTS description     TEXT,
  ADD COLUMN IF NOT EXISTS notes           TEXT,
  ADD COLUMN IF NOT EXISTS category_id     UUID,            -- FK added after categories table
  ADD COLUMN IF NOT EXISTS merchant_id     UUID,            -- FK added after merchants table
  ADD COLUMN IF NOT EXISTS is_transfer     BOOLEAN     NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS transfer_pair_id UUID,           -- self-ref for transfer matching
  ADD COLUMN IF NOT EXISTS excluded        BOOLEAN     NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS transaction_date DATE,
  ADD COLUMN IF NOT EXISTS updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS deleted_at      TIMESTAMPTZ;

-- Migrate occurred_at → transaction_date where not already set
UPDATE transactions
   SET transaction_date = occurred_at::DATE
 WHERE transaction_date IS NULL AND occurred_at IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_transactions_user_id          ON transactions (user_id);
CREATE INDEX IF NOT EXISTS idx_transactions_account_id       ON transactions (account_id);
CREATE INDEX IF NOT EXISTS idx_transactions_transaction_date ON transactions (transaction_date);
CREATE INDEX IF NOT EXISTS idx_transactions_category_id      ON transactions (category_id);
CREATE INDEX IF NOT EXISTS idx_transactions_merchant_id      ON transactions (merchant_id);
CREATE INDEX IF NOT EXISTS idx_transactions_user_date        ON transactions (user_id, transaction_date DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_deleted_at       ON transactions (deleted_at) WHERE deleted_at IS NOT NULL;

-- =============================================================================
-- ALTER TABLE: ledger_entries — add entry_type, FKs, reconciliation flag
-- =============================================================================

ALTER TABLE ledger_entries
  ADD COLUMN IF NOT EXISTS entry_type      TEXT        NOT NULL DEFAULT 'debit'
                                           CHECK (entry_type IN ('debit', 'credit')),
  ADD COLUMN IF NOT EXISTS is_reconciled   BOOLEAN     NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS currency        TEXT        NOT NULL DEFAULT 'INR',
  ADD COLUMN IF NOT EXISTS inr_equivalent  NUMERIC(20,4),
  ADD COLUMN IF NOT EXISTS created_at      TIMESTAMPTZ NOT NULL DEFAULT now();
  -- NOTE: ledger_entries are immutable; no updated_at or deleted_at

-- Enforce positive amounts (sign is encoded in entry_type)
ALTER TABLE ledger_entries
  DROP CONSTRAINT IF EXISTS chk_ledger_amount_positive;
ALTER TABLE ledger_entries
  ADD CONSTRAINT chk_ledger_amount_positive CHECK (amount > 0);

CREATE INDEX IF NOT EXISTS idx_ledger_account_posted       ON ledger_entries (account_id, posted_at DESC);
CREATE INDEX IF NOT EXISTS idx_ledger_transaction_id       ON ledger_entries (transaction_id);
CREATE INDEX IF NOT EXISTS idx_ledger_reference_id         ON ledger_entries (reference_id);
CREATE INDEX IF NOT EXISTS idx_ledger_is_reconciled        ON ledger_entries (is_reconciled);

-- =============================================================================
-- ALTER TABLE: positions — add instrument FK, cost_basis, audit columns
-- =============================================================================

ALTER TABLE positions
  ADD COLUMN IF NOT EXISTS cost_basis   NUMERIC(20,8),    -- average purchase price per unit
  ADD COLUMN IF NOT EXISTS currency     TEXT        NOT NULL DEFAULT 'INR',
  ADD COLUMN IF NOT EXISTS updated_at   TIMESTAMPTZ NOT NULL DEFAULT now();

CREATE INDEX IF NOT EXISTS idx_positions_account_id    ON positions (account_id);
CREATE INDEX IF NOT EXISTS idx_positions_instrument_id ON positions (instrument_id);

-- =============================================================================
-- ALTER TABLE: snapshots — wire to users, add type
-- =============================================================================

ALTER TABLE snapshots
  ADD COLUMN IF NOT EXISTS snapshot_type TEXT DEFAULT 'net_worth'
                           CHECK (snapshot_type IN ('net_worth','portfolio','ledger','backtest')),
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

-- =============================================================================
-- NEW TABLE: instruments (security / fund catalog)
-- =============================================================================

CREATE TABLE IF NOT EXISTS instruments (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  ticker          TEXT        NOT NULL,                  -- NSE symbol, AMFI code, etc.
  exchange        TEXT        NOT NULL,                  -- NSE | BSE | AMFI | MCX | NCDEX | MANUAL
  isin            TEXT,                                  -- ISIN (unique per company, not per exchange)
  name            TEXT        NOT NULL,
  asset_class     asset_class_enum NOT NULL DEFAULT 'EQUITY',
  asset_sub_class asset_sub_class_enum,
  currency        TEXT        NOT NULL DEFAULT 'INR',
  sector          TEXT,
  industry        TEXT,
  amfi_code       TEXT,                                  -- AMFI scheme code for mutual funds
  bse_code        TEXT,                                  -- BSE scrip code (numeric)
  is_active       BOOLEAN     NOT NULL DEFAULT TRUE,
  data_source     TEXT        NOT NULL DEFAULT 'manual', -- nse_eod | bse_eod | amfi | yahoo | manual
  scraper_config  JSONB,                                 -- custom scraper hints per instrument
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_instruments_ticker_exchange UNIQUE (ticker, exchange)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_instruments_isin
  ON instruments (isin) WHERE isin IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_instruments_amfi_code
  ON instruments (amfi_code) WHERE amfi_code IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_instruments_asset_class    ON instruments (asset_class);
CREATE INDEX IF NOT EXISTS idx_instruments_exchange       ON instruments (exchange);
CREATE INDEX IF NOT EXISTS idx_instruments_is_active      ON instruments (is_active);
CREATE INDEX IF NOT EXISTS idx_instruments_name           ON instruments USING gin (to_tsvector('english', name));

-- Add proper FK to positions now that instruments table exists
ALTER TABLE positions
  DROP CONSTRAINT IF EXISTS fk_positions_instrument;
ALTER TABLE positions
  ADD CONSTRAINT fk_positions_instrument
    FOREIGN KEY (instrument_id) REFERENCES instruments(id) ON DELETE RESTRICT;

-- Enforce unique position per account+instrument (one row per live holding)
ALTER TABLE positions
  DROP CONSTRAINT IF EXISTS uq_positions_account_instrument;
ALTER TABLE positions
  ADD CONSTRAINT uq_positions_account_instrument UNIQUE (account_id, instrument_id);

-- =============================================================================
-- NEW TABLE: instrument_prices (EOD price history)
-- =============================================================================

CREATE TABLE IF NOT EXISTS instrument_prices (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  instrument_id   UUID        NOT NULL REFERENCES instruments(id) ON DELETE CASCADE,
  price_date      DATE        NOT NULL,
  open            NUMERIC(20,4),
  high            NUMERIC(20,4),
  low             NUMERIC(20,4),
  close           NUMERIC(20,4) NOT NULL,
  volume          BIGINT,
  adjusted_close  NUMERIC(20,4),
  currency        TEXT        NOT NULL DEFAULT 'INR',
  source          TEXT        NOT NULL DEFAULT 'manual', -- nse_eod | bse_eod | yahoo | manual
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_instrument_prices UNIQUE (instrument_id, price_date, source)
);

CREATE INDEX IF NOT EXISTS idx_instrument_prices_instrument_date
  ON instrument_prices (instrument_id, price_date DESC);
CREATE INDEX IF NOT EXISTS idx_instrument_prices_date
  ON instrument_prices (price_date DESC);

-- =============================================================================
-- NEW TABLE: mutual_fund_nav (AMFI NAV data, separate from EOD prices)
-- =============================================================================

CREATE TABLE IF NOT EXISTS mutual_fund_nav (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  instrument_id UUID        NOT NULL REFERENCES instruments(id) ON DELETE CASCADE,
  amfi_code     TEXT        NOT NULL,
  nav_date      DATE        NOT NULL,
  nav           NUMERIC(20,4) NOT NULL,                 -- NAV per unit in INR
  scheme_name   TEXT,
  source        TEXT        NOT NULL DEFAULT 'amfi',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_mf_nav UNIQUE (amfi_code, nav_date)
);

CREATE INDEX IF NOT EXISTS idx_mf_nav_instrument_date
  ON mutual_fund_nav (instrument_id, nav_date DESC);
CREATE INDEX IF NOT EXISTS idx_mf_nav_amfi_code
  ON mutual_fund_nav (amfi_code, nav_date DESC);

-- =============================================================================
-- NEW TABLE: exchange_rates (FX rates, base INR)
-- =============================================================================

CREATE TABLE IF NOT EXISTS exchange_rates (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  from_currency TEXT        NOT NULL,                   -- USD, EUR, GBP, etc.
  to_currency   TEXT        NOT NULL DEFAULT 'INR',
  rate          NUMERIC(20,8) NOT NULL,
  rate_date     DATE        NOT NULL,
  source        TEXT        NOT NULL DEFAULT 'rbi',     -- rbi | openexchangerates | manual
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_exchange_rates UNIQUE (from_currency, to_currency, rate_date)
);

CREATE INDEX IF NOT EXISTS idx_exchange_rates_lookup
  ON exchange_rates (from_currency, to_currency, rate_date DESC);

-- =============================================================================
-- NEW TABLE: categories (hierarchical expense/income categories)
-- =============================================================================

CREATE TABLE IF NOT EXISTS categories (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  parent_id       UUID        REFERENCES categories(id) ON DELETE SET NULL,
  name            TEXT        NOT NULL,
  classification  TEXT        NOT NULL DEFAULT 'expense'
                  CHECK (classification IN ('income', 'expense', 'transfer', 'investment')),
  color           TEXT        NOT NULL DEFAULT '#6172F3',
  icon            TEXT        NOT NULL DEFAULT 'shapes',
  is_system       BOOLEAN     NOT NULL DEFAULT FALSE,   -- system categories survive user changes
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_categories_user_name_parent UNIQUE (user_id, name, parent_id)
);

CREATE INDEX IF NOT EXISTS idx_categories_user_id   ON categories (user_id);
CREATE INDEX IF NOT EXISTS idx_categories_parent_id ON categories (parent_id);

-- Now add the FK from transactions to categories
ALTER TABLE transactions
  DROP CONSTRAINT IF EXISTS fk_transactions_category;
ALTER TABLE transactions
  ADD CONSTRAINT fk_transactions_category
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL;

-- =============================================================================
-- NEW TABLE: merchants (normalized payees)
-- =============================================================================

CREATE TABLE IF NOT EXISTS merchants (
  id                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             UUID        REFERENCES users(id) ON DELETE CASCADE,
  name                TEXT        NOT NULL,
  normalized_name     TEXT        NOT NULL,             -- lowercase, stripped for fuzzy match
  logo_url            TEXT,
  website_url         TEXT,
  default_category_id UUID        REFERENCES categories(id) ON DELETE SET NULL,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_merchants_user_name UNIQUE (user_id, normalized_name)
);

CREATE INDEX IF NOT EXISTS idx_merchants_user_id         ON merchants (user_id);
CREATE INDEX IF NOT EXISTS idx_merchants_normalized_name ON merchants (normalized_name);

-- Now add the FK from transactions to merchants
ALTER TABLE transactions
  DROP CONSTRAINT IF EXISTS fk_transactions_merchant;
ALTER TABLE transactions
  ADD CONSTRAINT fk_transactions_merchant
    FOREIGN KEY (merchant_id) REFERENCES merchants(id) ON DELETE SET NULL;

-- =============================================================================
-- NEW TABLE: tags
-- =============================================================================

CREATE TABLE IF NOT EXISTS tags (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name        TEXT        NOT NULL,
  color       TEXT        NOT NULL DEFAULT '#e99537',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_tags_user_name UNIQUE (user_id, name)
);

CREATE INDEX IF NOT EXISTS idx_tags_user_id ON tags (user_id);

-- =============================================================================
-- NEW TABLE: transaction_tags (M2M)
-- =============================================================================

CREATE TABLE IF NOT EXISTS transaction_tags (
  transaction_id  UUID  NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
  tag_id          UUID  NOT NULL REFERENCES tags(id)          ON DELETE CASCADE,
  PRIMARY KEY (transaction_id, tag_id)
);

CREATE INDEX IF NOT EXISTS idx_transaction_tags_tag_id ON transaction_tags (tag_id);

-- =============================================================================
-- NEW TABLE: account_balances (daily snapshots, mirrors Maybe's balances)
-- =============================================================================

CREATE TABLE IF NOT EXISTS account_balances (
  id                    UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id            UUID        NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  balance_date          DATE        NOT NULL,
  opening_balance       NUMERIC(20,4) NOT NULL DEFAULT 0,
  closing_balance       NUMERIC(20,4) NOT NULL,
  cash_inflows          NUMERIC(20,4) NOT NULL DEFAULT 0,
  cash_outflows         NUMERIC(20,4) NOT NULL DEFAULT 0,
  non_cash_inflows      NUMERIC(20,4) NOT NULL DEFAULT 0,  -- investment buys
  non_cash_outflows     NUMERIC(20,4) NOT NULL DEFAULT 0,  -- investment sells
  net_market_movement   NUMERIC(20,4) NOT NULL DEFAULT 0,  -- price change on held positions
  currency              TEXT        NOT NULL DEFAULT 'INR',
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_account_balances UNIQUE (account_id, balance_date)
);

CREATE INDEX IF NOT EXISTS idx_account_balances_account_date
  ON account_balances (account_id, balance_date DESC);

-- =============================================================================
-- NEW TABLE: ingest_jobs (import session tracking)
-- =============================================================================

CREATE TABLE IF NOT EXISTS ingest_jobs (
  id                    UUID              PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id               UUID              NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  account_id            UUID              REFERENCES accounts(id) ON DELETE SET NULL,
  original_filename     TEXT              NOT NULL,
  file_hash             TEXT              NOT NULL,             -- SHA-256 of raw upload
  vendor                TEXT,                                   -- hdfc | icici | zerodha | manual
  vendor_mapping_name   TEXT,
  status                ingest_status_enum NOT NULL DEFAULT 'pending',
  total_rows            INT,
  parsed_rows           INT,
  committed_rows        INT,
  error_rows            INT,
  duplicate_rows        INT,
  error_detail          JSONB,
  started_at            TIMESTAMPTZ,
  completed_at          TIMESTAMPTZ,
  created_at            TIMESTAMPTZ       NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ       NOT NULL DEFAULT now(),
  CONSTRAINT uq_ingest_jobs_user_file UNIQUE (user_id, file_hash)
);

CREATE INDEX IF NOT EXISTS idx_ingest_jobs_user_id    ON ingest_jobs (user_id);
CREATE INDEX IF NOT EXISTS idx_ingest_jobs_status     ON ingest_jobs (status);
CREATE INDEX IF NOT EXISTS idx_ingest_jobs_created_at ON ingest_jobs (created_at DESC);

-- =============================================================================
-- NEW TABLE: ingest_rows (staged parsed rows, idempotent by row_hash)
-- =============================================================================

CREATE TABLE IF NOT EXISTS ingest_rows (
  id                UUID                  PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id            UUID                  NOT NULL REFERENCES ingest_jobs(id) ON DELETE CASCADE,
  row_index         INT                   NOT NULL,
  row_hash          TEXT                  UNIQUE NOT NULL,        -- idempotency key
  raw_data          JSONB                 NOT NULL,               -- original CSV row as JSON
  normalized_data   JSONB,                                        -- after vendor mapping applied
  transaction_date  DATE,
  description       TEXT,
  debit             NUMERIC(20,4),
  credit            NUMERIC(20,4),
  balance           NUMERIC(20,4),
  currency          TEXT                  NOT NULL DEFAULT 'INR',
  category_id       UUID                  REFERENCES categories(id) ON DELETE SET NULL,
  merchant_id       UUID                  REFERENCES merchants(id) ON DELETE SET NULL,
  status            ingest_row_status_enum NOT NULL DEFAULT 'staged',
  error_detail      TEXT,
  transaction_id    UUID                  REFERENCES transactions(id) ON DELETE SET NULL,
  created_at        TIMESTAMPTZ           NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ingest_rows_job_id          ON ingest_rows (job_id);
CREATE INDEX IF NOT EXISTS idx_ingest_rows_status          ON ingest_rows (job_id, status);
CREATE INDEX IF NOT EXISTS idx_ingest_rows_row_hash        ON ingest_rows (row_hash);
CREATE INDEX IF NOT EXISTS idx_ingest_rows_transaction_date ON ingest_rows (transaction_date);

-- =============================================================================
-- NEW TABLE: salary_events (India-specific salary breakdown)
-- =============================================================================

CREATE TABLE IF NOT EXISTS salary_events (
  id                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  account_id          UUID        NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
  transaction_id      UUID        REFERENCES transactions(id) ON DELETE SET NULL,
  salary_month        DATE        NOT NULL,                   -- first day of month, e.g. 2024-07-01
  gross_salary        NUMERIC(20,4) NOT NULL,
  basic_salary        NUMERIC(20,4),
  hra                 NUMERIC(20,4),                          -- House Rent Allowance
  special_allowance   NUMERIC(20,4),
  lta                 NUMERIC(20,4),                          -- Leave Travel Allowance
  pf_employee         NUMERIC(20,4),                          -- Employee PF (12% of basic)
  pf_employer         NUMERIC(20,4),                          -- Employer PF (12% of basic)
  professional_tax    NUMERIC(20,4),                          -- State-specific (~₹200/month)
  tds                 NUMERIC(20,4),                          -- Tax Deducted at Source
  net_salary          NUMERIC(20,4) NOT NULL,
  employer            TEXT,
  notes               TEXT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_salary_events UNIQUE (user_id, salary_month, employer)
);

CREATE INDEX IF NOT EXISTS idx_salary_events_user_id      ON salary_events (user_id);
CREATE INDEX IF NOT EXISTS idx_salary_events_salary_month ON salary_events (user_id, salary_month DESC);

-- =============================================================================
-- NEW TABLE: budget_periods
-- =============================================================================

CREATE TABLE IF NOT EXISTS budget_periods (
  id                      UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id                 UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  period_start            DATE        NOT NULL,
  period_end              DATE        NOT NULL,
  total_income_budget     NUMERIC(20,4),
  total_expense_budget    NUMERIC(20,4),
  currency                TEXT        NOT NULL DEFAULT 'INR',
  notes                   TEXT,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_budget_periods UNIQUE (user_id, period_start, period_end),
  CONSTRAINT chk_budget_period_dates CHECK (period_end > period_start)
);

CREATE INDEX IF NOT EXISTS idx_budget_periods_user_id      ON budget_periods (user_id);
CREATE INDEX IF NOT EXISTS idx_budget_periods_period_start ON budget_periods (user_id, period_start);

-- =============================================================================
-- NEW TABLE: budget_lines
-- =============================================================================

CREATE TABLE IF NOT EXISTS budget_lines (
  id                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  budget_period_id    UUID        NOT NULL REFERENCES budget_periods(id) ON DELETE CASCADE,
  category_id         UUID        NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  budgeted_amount     NUMERIC(20,4) NOT NULL CHECK (budgeted_amount >= 0),
  currency            TEXT        NOT NULL DEFAULT 'INR',
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_budget_lines UNIQUE (budget_period_id, category_id)
);

CREATE INDEX IF NOT EXISTS idx_budget_lines_budget_period ON budget_lines (budget_period_id);
CREATE INDEX IF NOT EXISTS idx_budget_lines_category      ON budget_lines (category_id);

-- =============================================================================
-- NEW TABLE: net_worth_snapshots (periodic net worth calculations)
-- =============================================================================

CREATE TABLE IF NOT EXISTS net_worth_snapshots (
  id                    UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id               UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  snapshot_date         DATE        NOT NULL,
  total_assets          NUMERIC(20,4) NOT NULL DEFAULT 0,
  total_liabilities     NUMERIC(20,4) NOT NULL DEFAULT 0,
  net_worth             NUMERIC(20,4) GENERATED ALWAYS AS (total_assets - total_liabilities) STORED,
  equity_value          NUMERIC(20,4) NOT NULL DEFAULT 0,   -- stocks + equity MFs
  debt_value            NUMERIC(20,4) NOT NULL DEFAULT 0,   -- bonds, debt MFs, FD
  cash_value            NUMERIC(20,4) NOT NULL DEFAULT 0,   -- savings + current accounts
  real_estate_value     NUMERIC(20,4) NOT NULL DEFAULT 0,
  other_value           NUMERIC(20,4) NOT NULL DEFAULT 0,
  currency              TEXT        NOT NULL DEFAULT 'INR',
  provenance            JSONB,                              -- { job_id?, calculation_method, account_breakdown }
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_net_worth_snapshots UNIQUE (user_id, snapshot_date)
);

CREATE INDEX IF NOT EXISTS idx_net_worth_snapshots_user_date
  ON net_worth_snapshots (user_id, snapshot_date DESC);

-- =============================================================================
-- SEED: system categories (India-specific defaults)
-- NOTE: These use a placeholder user_id = '00000000-0000-0000-0000-000000000000'
--       which should be replaced with the actual first user_id after registration.
--       In practice, seed via application code on first-user creation.
-- =============================================================================

-- Income categories
-- INSERT INTO categories (user_id, name, classification, color, icon, is_system) VALUES
--   ('<user_id>', 'Salary',               'income',     '#22c55e', 'briefcase',   TRUE),
--   ('<user_id>', 'Freelance',            'income',     '#22c55e', 'laptop',      TRUE),
--   ('<user_id>', 'Dividends',            'income',     '#22c55e', 'trending-up', TRUE),
--   ('<user_id>', 'Interest',             'income',     '#22c55e', 'percent',     TRUE),
--   ('<user_id>', 'Rental',               'income',     '#22c55e', 'home',        TRUE),
--   ('<user_id>', 'Other Income',         'income',     '#22c55e', 'plus',        TRUE),
-- Expense categories
--   ('<user_id>', 'Food & Dining',        'expense',    '#f97316', 'utensils',    TRUE),
--   ('<user_id>', 'Groceries',            'expense',    '#f97316', 'shopping-bag',TRUE),
--   ('<user_id>', 'Transport',            'expense',    '#3b82f6', 'car',         TRUE),
--   ('<user_id>', 'Fuel',                 'expense',    '#3b82f6', 'fuel',        TRUE),
--   ('<user_id>', 'Rent',                 'expense',    '#8b5cf6', 'home',        TRUE),
--   ('<user_id>', 'Utilities',            'expense',    '#8b5cf6', 'zap',         TRUE),
--   ('<user_id>', 'Mobile & Internet',    'expense',    '#8b5cf6', 'smartphone',  TRUE),
--   ('<user_id>', 'Health & Medical',     'expense',    '#ef4444', 'heart',       TRUE),
--   ('<user_id>', 'Shopping',             'expense',    '#ec4899', 'shopping-cart',TRUE),
--   ('<user_id>', 'Entertainment',        'expense',    '#a855f7', 'film',        TRUE),
--   ('<user_id>', 'Education',            'expense',    '#06b6d4', 'book',        TRUE),
--   ('<user_id>', 'Travel',               'expense',    '#0ea5e9', 'plane',       TRUE),
--   ('<user_id>', 'Insurance',            'expense',    '#64748b', 'shield',      TRUE),
--   ('<user_id>', 'EMI / Loan Repayment', 'expense',    '#dc2626', 'credit-card', TRUE),
-- Investment categories
--   ('<user_id>', 'Mutual Fund',          'investment', '#f59e0b', 'trending-up', TRUE),
--   ('<user_id>', 'Stocks',               'investment', '#10b981', 'bar-chart-2', TRUE),
--   ('<user_id>', 'PPF / EPF',            'investment', '#14b8a6', 'shield',      TRUE),
--   ('<user_id>', 'Fixed Deposit',        'investment', '#6366f1', 'lock',        TRUE),
--   ('<user_id>', 'Gold',                 'investment', '#eab308', 'star',        TRUE);

-- =============================================================================
-- SEED: Top NSE instruments (Nifty 50 sample)
-- =============================================================================

INSERT INTO instruments (ticker, exchange, isin, name, asset_class, asset_sub_class, sector)
VALUES
  ('RELIANCE',    'NSE', 'INE002A01018', 'Reliance Industries Ltd',              'EQUITY', 'STOCK', 'Energy'),
  ('HDFCBANK',    'NSE', 'INE040A01034', 'HDFC Bank Ltd',                        'EQUITY', 'STOCK', 'Financials'),
  ('ICICIBANK',   'NSE', 'INE090A01021', 'ICICI Bank Ltd',                       'EQUITY', 'STOCK', 'Financials'),
  ('INFY',        'NSE', 'INE009A01021', 'Infosys Ltd',                          'EQUITY', 'STOCK', 'Technology'),
  ('TCS',         'NSE', 'INE467B01029', 'Tata Consultancy Services Ltd',        'EQUITY', 'STOCK', 'Technology'),
  ('HINDUNILVR',  'NSE', 'INE030A01027', 'Hindustan Unilever Ltd',               'EQUITY', 'STOCK', 'Consumer'),
  ('ITC',         'NSE', 'INE154A01025', 'ITC Ltd',                              'EQUITY', 'STOCK', 'Consumer'),
  ('SBIN',        'NSE', 'INE062A01020', 'State Bank of India',                  'EQUITY', 'STOCK', 'Financials'),
  ('KOTAKBANK',   'NSE', 'INE237A01028', 'Kotak Mahindra Bank Ltd',              'EQUITY', 'STOCK', 'Financials'),
  ('LT',          'NSE', 'INE018A01030', 'Larsen & Toubro Ltd',                  'EQUITY', 'STOCK', 'Industrials'),
  ('AXISBANK',    'NSE', 'INE238A01034', 'Axis Bank Ltd',                        'EQUITY', 'STOCK', 'Financials'),
  ('BAJFINANCE',  'NSE', 'INE296A01024', 'Bajaj Finance Ltd',                    'EQUITY', 'STOCK', 'Financials'),
  ('WIPRO',       'NSE', 'INE075A01022', 'Wipro Ltd',                            'EQUITY', 'STOCK', 'Technology'),
  ('MARUTI',      'NSE', 'INE585B01010', 'Maruti Suzuki India Ltd',              'EQUITY', 'STOCK', 'Automotive'),
  ('HCLTECH',     'NSE', 'INE860A01027', 'HCL Technologies Ltd',                 'EQUITY', 'STOCK', 'Technology'),
  ('SUNPHARMA',   'NSE', 'INE044A01036', 'Sun Pharmaceutical Industries Ltd',    'EQUITY', 'STOCK', 'Healthcare'),
  ('TATAMOTORS',  'NSE', 'INE155A01022', 'Tata Motors Ltd',                      'EQUITY', 'STOCK', 'Automotive'),
  ('ONGC',        'NSE', 'INE213A01029', 'Oil & Natural Gas Corporation Ltd',    'EQUITY', 'STOCK', 'Energy'),
  ('NTPC',        'NSE', 'INE733E01010', 'NTPC Ltd',                             'EQUITY', 'STOCK', 'Utilities'),
  ('POWERGRID',   'NSE', 'INE752E01010', 'Power Grid Corporation of India Ltd',  'EQUITY', 'STOCK', 'Utilities'),
  -- Popular Large-Cap Mutual Funds (AMFI codes)
  ('119598', 'AMFI', NULL, 'Parag Parikh Flexi Cap Fund - Direct Growth',        'EQUITY', 'MUTUALFUND', NULL),
  ('120503', 'AMFI', NULL, 'Mirae Asset Large Cap Fund - Direct Growth',         'EQUITY', 'MUTUALFUND', NULL),
  ('119062', 'AMFI', NULL, 'HDFC Flexi Cap Fund - Direct Growth',                'EQUITY', 'MUTUALFUND', NULL),
  ('118989', 'AMFI', NULL, 'SBI Blue Chip Fund - Direct Growth',                 'EQUITY', 'MUTUALFUND', NULL),
  ('120716', 'AMFI', NULL, 'Axis Bluechip Fund - Direct Growth',                 'EQUITY', 'MUTUALFUND', NULL),
  ('147946', 'AMFI', NULL, 'Navi Nifty 50 Index Fund - Direct Growth',           'EQUITY', 'MUTUALFUND', NULL),
  ('120465', 'AMFI', NULL, 'HDFC Short Term Debt Fund - Direct Growth',          'DEBT',   'MUTUALFUND', NULL),
  ('120841', 'AMFI', NULL, 'Nippon India Liquid Fund - Direct Growth',           'CASH',   'LIQUID_FUND', NULL)
ON CONFLICT (ticker, exchange) DO NOTHING;

-- Update amfi_code for mutual fund instruments
UPDATE instruments SET amfi_code = ticker
 WHERE exchange = 'AMFI';

-- =============================================================================
-- VIEWS: convenience views for common queries
-- =============================================================================

-- Latest price for each instrument
CREATE OR REPLACE VIEW v_latest_instrument_prices AS
SELECT DISTINCT ON (instrument_id)
  instrument_id,
  price_date,
  close AS latest_price,
  adjusted_close,
  currency,
  source
FROM instrument_prices
ORDER BY instrument_id, price_date DESC;

-- Latest NAV for each mutual fund
CREATE OR REPLACE VIEW v_latest_mf_nav AS
SELECT DISTINCT ON (instrument_id)
  instrument_id,
  amfi_code,
  nav_date,
  nav AS latest_nav,
  scheme_name
FROM mutual_fund_nav
ORDER BY instrument_id, nav_date DESC;

-- Current portfolio positions with live values
CREATE OR REPLACE VIEW v_portfolio_positions AS
SELECT
  p.id            AS position_id,
  p.account_id,
  p.instrument_id,
  i.ticker,
  i.exchange,
  i.name          AS instrument_name,
  i.asset_class,
  i.asset_sub_class,
  p.quantity,
  p.cost_basis,
  p.currency,
  COALESCE(lp.latest_price, ln.latest_nav) AS current_price,
  COALESCE(lp.price_date, ln.nav_date)     AS price_as_of,
  p.quantity * COALESCE(lp.latest_price, ln.latest_nav) AS current_value,
  p.quantity * COALESCE(lp.latest_price, ln.latest_nav)
    - p.quantity * p.cost_basis             AS unrealized_pnl,
  CASE
    WHEN p.cost_basis > 0 THEN
      ROUND(
        (p.quantity * COALESCE(lp.latest_price, ln.latest_nav) / (p.quantity * p.cost_basis) - 1) * 100,
        2
      )
    ELSE NULL
  END AS unrealized_pnl_pct
FROM positions p
JOIN instruments i ON i.id = p.instrument_id
LEFT JOIN v_latest_instrument_prices lp ON lp.instrument_id = p.instrument_id
LEFT JOIN v_latest_mf_nav ln ON ln.instrument_id = p.instrument_id
WHERE p.quantity > 0;

-- Monthly spending by category
CREATE OR REPLACE VIEW v_monthly_category_spending AS
SELECT
  t.user_id,
  DATE_TRUNC('month', t.transaction_date) AS month,
  c.name                                   AS category_name,
  c.classification,
  SUM(t.amount)                            AS total_amount,
  COUNT(*)                                 AS transaction_count,
  t.currency
FROM transactions t
LEFT JOIN categories c ON c.id = t.category_id
WHERE t.deleted_at IS NULL
  AND t.transaction_date IS NOT NULL
GROUP BY t.user_id, DATE_TRUNC('month', t.transaction_date), c.name, c.classification, t.currency;

-- =============================================================================
-- FUNCTIONS: utility functions
-- =============================================================================

-- Auto-update updated_at trigger function
CREATE OR REPLACE FUNCTION trigger_set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply updated_at trigger to all mutable tables
DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'users', 'accounts', 'transactions', 'instruments',
    'categories', 'merchants', 'ingest_jobs', 'salary_events',
    'budget_periods', 'budget_lines', 'tags'
  ] LOOP
    EXECUTE format('
      DROP TRIGGER IF EXISTS trg_%s_updated_at ON %s;
      CREATE TRIGGER trg_%s_updated_at
        BEFORE UPDATE ON %s
        FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();
    ', t, t, t, t);
  END LOOP;
END $$;

-- Ledger balance validation function
-- Ensures every transaction maintains double-entry balance:
-- sum(debit entries) = sum(credit entries)
CREATE OR REPLACE FUNCTION validate_ledger_balance(p_transaction_id UUID)
RETURNS BOOLEAN AS $$
DECLARE
  debit_sum  NUMERIC;
  credit_sum NUMERIC;
BEGIN
  SELECT
    SUM(CASE WHEN entry_type = 'debit'  THEN amount ELSE 0 END),
    SUM(CASE WHEN entry_type = 'credit' THEN amount ELSE 0 END)
  INTO debit_sum, credit_sum
  FROM ledger_entries
  WHERE transaction_id = p_transaction_id;

  RETURN COALESCE(debit_sum, 0) = COALESCE(credit_sum, 0);
END;
$$ LANGUAGE plpgsql;

-- =============================================================================
-- SCHEMA RECORD
-- =============================================================================

CREATE TABLE IF NOT EXISTS schema_migrations (
  version    TEXT        PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO schema_migrations (version) VALUES ('002_enhanced_schema')
  ON CONFLICT (version) DO NOTHING;
