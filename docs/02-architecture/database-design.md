# Database design — detailed

Design goals
- Low-latency queries for recent transactions and dashboard reads
- Deterministic idempotency at both preview (per ingest job) and persistence levels
- Full audit trail: preserve raw_data and normalized_data for each ingest_row and related transaction
- Support for future double-entry ledger without schema churn

Core entities

USERS
- id UUID PRIMARY KEY
- email TEXT UNIQUE NOT NULL
- password_hash TEXT (local demo only; production integrates with external identity)
- created_at TIMESTAMP

ACCOUNTS
- id UUID PRIMARY KEY
- user_id UUID REFERENCES users(id) ON DELETE CASCADE
- name TEXT
- type TEXT
- currency TEXT

INGEST_JOBS
- id UUID PRIMARY KEY
- user_id UUID REFERENCES users(id)
- original_filename TEXT
- file_hash TEXT
- vendor_hint TEXT
- parser_version TEXT
- status TEXT (created, parsed, preview_ready, confirmed, failed)
- total_rows INTEGER
- parsed_rows INTEGER
- low_confidence_count INTEGER
- created_at TIMESTAMP

INGEST_ROWS
- id UUID PRIMARY KEY
- job_id UUID REFERENCES ingest_jobs(id) ON DELETE CASCADE
- row_index INTEGER
- row_hash TEXT NOT NULL -- canonical SHA-256
- raw_data JSONB -- original extracted fields/snippets
- normalized_data JSONB -- canonical fields
- transaction_date DATE
- amount NUMERIC(18,8)
- currency TEXT
- description TEXT
- vendor_hint TEXT
- status TEXT DEFAULT 'staged'
- transaction_id UUID NULL REFERENCES transactions(id)

TRANSACTIONS
- id UUID PRIMARY KEY
- user_id UUID REFERENCES users(id)
- source TEXT CHECK (source IN ('csv','pdf','manual'))
- occurred_at TIMESTAMP
- amount NUMERIC(18,8)
- currency TEXT
- metadata JSONB -- includes parser_version, raw_snippet, vendor_hint
- source_row_hash TEXT NULL -- canonical row_hash from parser when available
- created_at TIMESTAMP

LEDGER_ENTRIES
- id UUID PRIMARY KEY
- transaction_id UUID REFERENCES transactions(id) ON DELETE CASCADE
- account_id UUID REFERENCES accounts(id)
- amount NUMERIC(18,8)
- currency TEXT
- entry_type TEXT CHECK (entry_type IN ('debit','credit'))

Indexes & uniqueness rules
- INGEST_ROWS: CREATE UNIQUE INDEX idx_ingest_rows_job_rowhash ON ingest_rows(job_id, row_hash);
  - Purpose: allow the same row_hash across different jobs while preventing duplicates inside a job
- TRANSACTIONS: CREATE UNIQUE INDEX idx_transactions_source_row_hash ON transactions(source_row_hash) WHERE source_row_hash IS NOT NULL;
  - Purpose: enforce persistence-level idempotency for parser-supplied row_hashes
- Additional indexes: created_at on transactions for dashboard reads; user_id filters for multi-tenant queries

Mermaid ERD (conceptual)

```mermaid
erDiagram
  USERS ||--o{ ACCOUNTS : owns
  USERS ||--o{ TRANSACTIONS : creates
  ACCOUNTS ||--o{ LEDGER_ENTRIES : contains
  TRANSACTIONS ||--o{ LEDGER_ENTRIES : posts
  INGEST_JOBS ||--o{ INGEST_ROWS : contains
  INGEST_ROWS }o--|| TRANSACTIONS : links
```

Row hashing algorithm (engineering note)
- Purpose: create a deterministic fingerprint of a parsed row to enable idempotency and reconciliation
- Steps (canonicalization):
  1. Date -> ISO-8601 (YYYY-MM-DD)
  2. Amount -> numeric string with 8 decimal places and sign (e.g., -1234.50000000)
  3. Vendor -> lowercase, strip punctuation, collapse whitespace
  4. Description -> trim, collapse whitespace, remove control characters
  5. Compose canonical JSON with stable key order: {"date":...,"amount":...,"vendor":...,"description":...}
  6. Compute SHA-256 hex digest of UTF-8 bytes
- Contract: the parser SHOULD compute row_hash using the same algorithm; backend validates or accepts parser-supplied row_hash

Migration & operational notes
- Add indexes concurrently where DB supports it to avoid long locks
- Migrations should include role provisioning checks (ensure financeuser exists)
- Provide a safe rollback path: add new index, backfill small sample, then switch constraints if needed

Testing guidance
- Unit tests validating hash parity between parser and backend
- Integration tests for ingest_rows ON CONFLICT behavior and transactions unique constraint
- Load tests for large statement imports to observe index behavior

Ledger migration example
- When migrating from single-entry ledger to double-entry:
  1. Add LEDGER_ENTRIES table (allowing NULL transaction_id initially)
  2. Backfill ledger entries from historical transactions in a separate job, writing to LEDGER_ENTRIES with a migration marker
  3. Add NOT NULL constraint and FK once backfill is validated
  4. Add balancing checks and reconciliation queries

Backups & retention
- Recommendation: regular logical backups (pg_dump) for local dev and scheduled snapshots in production
- Retention policy for raw uploads: configurable via env var (default 7 days). In production, store raw uploads in encrypted object storage with lifecycle rules

Performance & scaling notes
- Add created_at indexes for dashboard hot paths
- For very large ingest_rows tables, partitioning by created_at or job_id may be required
- Create indexes CONCURRENTLY to avoid long table locks during migration windows

