# System architecture — finance-os (detailed)

This document describes system components, service boundaries, operational trade-offs, and the concrete sequence for PDF/CSV ingestion, preview, and persistence. It separates current-state (what is implemented today) from the target-state (what Sprint 3+ will deliver).

Goals
- Clear separation of concerns between parser logic and ingestion orchestration
- Deterministic idempotency and provenance for every persisted transaction
- Local-first development experience with optional distributed deployment
- Explicit security controls for PII and password-protected PDFs

Components (detailed)
- Frontend (Next.js)
  - Responsibilities: file upload, preview editor, row-level edits, confirm action, transactions and dashboard views
  - Contract with backend: stable JSON API (imports, parse preview, confirm result)

- Backend API (Node/Express)
  - Responsibilities: receive uploads, coordinate parsing, persist ingest_jobs/ingest_rows, enforce idempotency, create transactions and ledger entries, expose transactions/dashboard endpoints
  - Important invariants: preview insert uses UNIQUE(job_id,row_hash), persisted transactions enforce UNIQUE(source_row_hash)
  - Operational: backend must validate parser schema (row_hash present) and record parser_version in ingest_job for reproducibility

- Parser Service (Python)
  - Responsibilities: classify documents (text vs scanned), extract tables/text, reconstruct wrapped descriptions, normalize fields, compute row_hash, compute parser_confidence
  - Interfaces: /parse endpoint accepting file blob or rows, returns normalized rows with: {row_index, row_hash, parser_confidence, normalized_data, raw_snippet}
  - Deployment options: embedded subprocess (local dev), HTTP microservice, or serverless worker. See ADR for decision rationale.

- OCR Worker
  - Responsibilities: perform high-cost OCR when scanner detection indicates image-based PDF
  - Characteristics: asynchronous processing, emits confidence scores, may run with retry/backoff, results merged into parse output

- Postgres (Authoritative store)
  - Responsibilities: store ingest_jobs, ingest_rows, transactions, ledger_entries, and audit metadata
  - Conventions: default local port mapping to 5433; migrations must be idempotent and check role provisioning

High-level system context (Mermaid)

```mermaid
flowchart LR
  U[User Browser] --> F[Frontend]
  F --> B[Backend API]
  B --> P[Parser Service]
  P --> OCR[OCR Worker]
  B --> DB[(Postgres)]
```

Sequence diagram: upload → parse → preview → confirm

```mermaid
sequenceDiagram
  participant U as User
  participant F as Frontend
  participant B as Backend
  participant P as Parser
  participant OCR as OCRWorker
  participant DB as Postgres

  U->>F: select file (CSV or PDF), optional password
  F->>B: POST /api/v1/imports (file)
  B->>P: POST /parse (file)
  alt parser detects scanned pages
    P->>OCR: submit pages for OCR
    OCR-->>P: OCR text
  end
  P-->>B: parsed rows [{row_index,row_hash,parser_confidence,normalized_data,raw_snippet}]
  B->>DB: create ingest_job (record parser_version)
  loop each row
    B->>DB: insert ingest_row (ON CONFLICT (job_id,row_hash) DO NOTHING)
  end
  B-->>F: job_id + preview rows
  U->>F: review & edit rows
  F->>B: POST /api/v1/imports/:id/confirm
  B->>DB: for each ingest_row -> if transaction with source_row_hash exists link else insert transaction and ledger_entries
  DB-->>B: persist results
  B-->>F: import result
```

Failure modes and mitigations
- Table detection false positives: surface raw_snippet and parser_confidence; require manual edit before confirm
- OCR misreads: mark rows as low confidence and route to human-in-the-loop corrections
- Large files/timeouts: stream pages and provide incremental preview; use background worker for OCR-heavy jobs
- Migration index conflicts: create indexes concurrently and provide backfill/validation steps
- Parser version drift: record parser_version and provide reparse tooling to re-run parsing when parser changes

Service contracts (JSON sketches)
- Parser /parse response (200):
  - { job_meta: {vendor_hint, pages, text_detected, parser_version}, rows: [{row_index, row_hash, parser_confidence, normalized: {date, amount, currency, vendor_hint, description}, raw_snippet}] }

Current-state vs Target-state
- Current (implemented):
  - CSV import → preview → confirm flow working with idempotency at job and persistence levels
  - Simple parser integrated for CSV and limited PDF text extraction
  - Transactions API and basic dashboard endpoint
- Target (Sprint 3+):
  - Reliable text-PDF extraction, OCR worker for scanned PDFs, vendor presets for common banks
  - Preview UI that emphasizes parser_confidence and guides users to correct low-confidence rows
  - Move toward double-entry ledger and account-aware dedupe

Operational considerations
- Parser deployment trade-offs:
  - Subprocess (local): simplest for dev but not ideal for scaling
  - HTTP microservice: clearer boundaries and easier autoscaling
  - Recommendation: start with subprocess in local dev; use microservice for production deployments (ADR to formalize)

Observability and health
- Backend: health endpoints, request tracing for import flows, structured logs with PII redaction
- Parser: expose metrics for parse time, OCR time, low-confidence row counts
- Postgres: monitor index bloat and migration durations for large tables
- Dashboards: create a lightweight Grafana dashboard for parse_duration and low_confidence metrics in production

Security & privacy notes
- Passwords for PDFs are accepted transiently by the parser and never persisted or logged
- Raw documents retained only per configurable retention (default 7 days)
- Logs must redact account numbers and national IDs
- Recommend encrypting raw uploads at rest in production and rotating keys via secret manager

Operational runbook (brief)
- How to recover a failed import: inspect ingest_job rows, re-run parser with verbose flag, re-submit confirm after fixes
- How to roll back a bad migration: deploy rollback migration and run integrity checks on ingest_rows/transactions
- How to perform parser upgrade: deploy new parser behind feature flag, compare low_confidence_rows_total, and run controlled rollouts

Additional operational guidance
- Parser-version rollbacks: when a parser change increases low_confidence_rows_total by >10% in production/staging, automatically flag the release and allow a rollback to previous parser_version.
- Reparse tooling: provide an admin endpoint to re-run parsing for a given ingest_job with a specified parser_version; store both versions of ingest_rows to allow diffing and audits.
- Backup & restore: export ingest_job metadata and ingest_rows for offline validation; backups must exclude raw PDFs unless encrypted object storage is used.

Security hardening checklist
- Ensure all endpoints accept files over TLS only in production
- Enforce rate limits on parse endpoints to avoid DoS by large PDFs
- Audit logs: include job_id and parser_version but redact PII fields before logging
- Secrets: store any production credentials (OCR/cloud keys, object storage keys) in a secrets manager; do not hardcode in config files

Operational metrics and dashboards
- Minimum metrics to expose:
  - parse_duration_seconds (histogram)
  - ocr_duration_seconds (histogram)
  - low_confidence_rows_total (counter)
  - parse_errors_total (counter)
- Alerting rules:
  - spike in parse_errors_total over a 5-minute window
  - sustained increase in low_confidence_rows_total after parser deploy

Runbook excerpt: recovering a bad parse
1. Identify job_id with high low_confidence_rows_total
2. Fetch ingest_rows and raw_snippets for manual inspection (apply redaction)
3. If parser bug, re-run parser with previous parser_version via admin reparse endpoint
4. If rows corrected manually, run confirm on corrected rows and link to ingest_job

Target-state architecture notes
- For production: parser as an HTTP microservice with autoscaling, OCR as a worker pool behind a queue (e.g., Redis/Sidekiq or RabbitMQ), and object storage for encrypted raw uploads.
- Consider deploying parser in a separate network segment with restricted egress for PCI/PII compliance

```mermaid
flowchart TD
  subgraph Frontend
    F[Next.js UI]
  end
  subgraph Backend
    B[Node/Express API]
    DB[(Postgres)]
  end
  subgraph Processing
    P[Parser Service]
    O[OCR Worker]
    Q[Queue]
  end
  F --> B
  B --> P
  P --> O
  B --> DB
  O --> Q
```
