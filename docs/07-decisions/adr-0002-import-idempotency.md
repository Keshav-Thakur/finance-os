# ADR 0002 — Import idempotency

Status: Accepted

Context
- Users import bank statements multiple times (same PDF/CSV re-uploads or repeated exports). A naive UNIQUE constraint on ingest_rows.row_hash caused previews to be suppressed across different import jobs, which prevented users from reviewing and confirming their own re-uploads.
- The requirement: allow each ingest job to preview its rows independently, while ensuring persisted transactions are not duplicated across jobs.

Decision
1. Enforce uniqueness at preview layer: INGEST_ROWS must be uniquely identified by the composite (job_id, row_hash). Implement via a UNIQUE(job_id, row_hash) index.
2. Enforce persistence-level idempotency: TRANSACTIONS will store source_row_hash (when available) and a partial unique index WHERE source_row_hash IS NOT NULL to prevent duplicate persisted transactions.
3. Parser-provided row_hash is authoritative when valid; backend may validate parity but should not recompute to avoid subtle differences across implementations.

Consequences
- User experience: each import job receives a full preview regardless of identical rows in other jobs.
- Data integrity: persisted transactions are deduplicated based on the canonical row_hash.
- Operational: migrations must carefully remove legacy global unique constraints and create the new per-job index, ideally using concurrent index creation to avoid table locks.

Migration guidance
- Detect presence of legacy global unique index (if exists) and plan a migration:
  1. Create new per-job index concurrently: CREATE UNIQUE INDEX CONCURRENTLY idx_ingest_rows_job_rowhash ON ingest_rows(job_id, row_hash);
  2. Backfill/validate that existing data conforms to new constraint on a staging environment
  3. Drop legacy global index once validated
- For very large tables, consider rolling migration with sampling and verification to reduce risk

Testing & Acceptance
- Integration tests must include scenarios:
  - Re-upload same CSV/PDF as a new ingest_job: preview should show rows (not be suppressed) and confirm should insert transactions only once
  - Cross-job re-uploads should not create duplicate transactions when source_row_hash is present
- Monitoring: add counters for "skipped inserts due to existing source_row_hash" to detect unexpected behavior

Metrics & runbook
- Key metrics: preview_rows_total, persisted_transactions_total, skipped_persist_due_to_source_row_hash_total
- Alerting: when skipped_persist_due_to_source_row_hash_total spikes unexpectedly, investigate parser changes or index corruption
- Runbook: steps to inspect ingest_job rows, verify index integrity, and replay parsing for affected jobs

Alternatives considered
- Recomputing row_hash in the backend: rejected due to potential divergence between parser and backend canonicalization
- Application-level dedupe only: rejected as brittle and error-prone

