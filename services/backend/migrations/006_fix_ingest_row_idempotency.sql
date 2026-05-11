-- 006_fix_ingest_row_idempotency.sql
-- Make ingest_rows row_hash uniqueness per-job and add transaction-level idempotency.
-- Idempotent: safe to run multiple times.

-- 1) Drop any UNIQUE constraint that enforces a global uniqueness on row_hash
DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN SELECT c.oid, c.conname FROM pg_constraint c
            JOIN pg_class t ON c.conrelid = t.oid
            WHERE t.relname = 'ingest_rows' AND c.contype = 'u'
  LOOP
    IF position('row_hash' IN pg_get_constraintdef(r.oid)) > 0 THEN
      EXECUTE format('ALTER TABLE ingest_rows DROP CONSTRAINT IF EXISTS %I', r.conname);
    END IF;
  END LOOP;
EXCEPTION WHEN OTHERS THEN
  -- best-effort: if pg_get_constraintdef or others not present, continue
  RAISE NOTICE 'warning dropping ingest_rows unique constraints: %', SQLERRM;
END$$;

-- 2) Drop any legacy index on row_hash (names may vary)
DROP INDEX IF EXISTS ingest_rows_row_hash_idx;
DROP INDEX IF EXISTS ingest_rows_row_hash_key;
DROP INDEX IF EXISTS idx_ingest_rows_row_hash;
DROP INDEX IF EXISTS ingest_rows_row_hash_unique;

-- 3) Create per-job unique index on (job_id, row_hash)
CREATE UNIQUE INDEX IF NOT EXISTS idx_ingest_rows_job_row_hash ON ingest_rows (job_id, row_hash);

-- 4) Ensure transactions has a source_row_hash for final idempotency
ALTER TABLE transactions ADD COLUMN IF NOT EXISTS source_row_hash TEXT;

-- 5) Create a unique index on transactions.source_row_hash to prevent duplicate persisted imports
-- Use a partial index so nulls are allowed and existing rows without source_row_hash don't break.
CREATE UNIQUE INDEX IF NOT EXISTS idx_transactions_source_row_hash ON transactions (source_row_hash) WHERE (source_row_hash IS NOT NULL);

-- 6) If desired later, this can be changed to UNIQUE(account_id, source_row_hash) once account_id is reliably set.

-- Done
