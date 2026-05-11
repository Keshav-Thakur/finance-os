# Roadmap — milestones and scope (detailed)

This roadmap describes deliverables, acceptance criteria, and the minimal scope for each milestone. It is deliberately conservative: features must pass the Documentation Acceptance Phase before downstream milestones start.

M0 — Local foundation (COMPLETED)
- CSV import -> preview -> confirm -> DB persistence
- Idempotency at preview (job_id,row_hash) and persistence (transactions.source_row_hash)
- Integration tests, data tests, frontend E2E

Deliverables
- Migrations applied locally
- Tests passing on developer machines
- Baseline observability for critical flows

M1 — CSV reliability & UX (near-term)
- Improve vendor mappings and preview editing ergonomics
- Harden CSV parsing for common export formats
- UX: bulk-edit, undo, and import audit trail

Acceptance
- CSV imports from representative exporters succeed without manual edits >80% in structural tests
- Preview editing flow supports undo and shows provenance for each edited row

M2 — PDF ingestion (Sprint 3 — next after docs acceptance)
- Implement PDF upload endpoint and parser integration
- Text-based PDF extraction using pdfplumber/pypdf
- Preview UI shows parser_confidence and raw_snippet
- Idempotency tests for PDF flow

Minimum scope for M2 (MUST)
- POST /api/v1/imports accepts PDF and returns job_id + preview
- Parser returns rows with row_hash and parser_confidence
- Preview UI prevents bulk confirm if low-confidence ratio > configurable threshold
- No real bank data used in tests or docs

Acceptance criteria for M2
- API: parse endpoint responds with structured rows including row_hash and parser_confidence
- Performance: 2–4 page text PDFs parse under 10s on typical developer machine
- Reliability: repeated uploads of same PDF do not create duplicate persisted transactions
- Observability: parse_duration and low_confidence counters available
- UX: preview surfaces raw_snippet and permits inline correction of low-confidence rows

M3 — OCR & scanned PDFs
- Add OCR worker (Tesseract local; optional cloud provider hooks)
- Queue and retry semantics for OCR
- UI flows to surface OCR low-confidence rows and assist corrections

Acceptance for M3
- OCR results are clearly labeled with lower confidence and require manual review
- OCR pipeline has retry/backoff and enqueues jobs to worker queue
- OCR job metrics and queue depth are observable

M4 — Categorization & Dashboard Intelligence
- Rule-based auto-categorization with review queue
- Aggregations: monthly spend by category, anomaly detection
- Action center on the dashboard for suggested recategorizations

M5 — Double-entry ledger & reconciliation
- Introduce balanced ledger entries per transaction
- Reconciliation UI to match imported transactions with existing ledger
- Migration plan with backfill steps for historical transactions

M6 — Portfolio & tax features
- Mutual funds import adapters, holdings aggregation, tax reports
- Export hooks for tax filing formats used in India

M7 — Production hardening
- Observability: metrics, tracing, structured logs (PII redaction)
- Secrets management, backup/restore, migration runbooks
- ADRs for production parser deployment and retention policies

Release & gating policy
- Documentation Acceptance Phase must pass for the critical docs before M2 begins
- Each milestone requires ADRs for architectural changes and an explicit migration plan
- Limit scope per milestone; avoid expanding non-essential features during implementation

Owners & responsibilities
- Product: defines acceptance criteria and prioritization
- Engineering lead: responsible for migrations, CI, and release gating
- Data/parser owner: responsible for parser accuracy, presets, and parser_versioning

Release cadence
- Aim for a small incremental release per milestone; M2 should be deployable to staging within a single sprint after docs acceptance

General notes
- Each milestone includes: acceptance tests, ADRs for major design decisions, migration and rollback plans
- Keep scope narrow per milestone; prefer iterative improvements over broad feature expansion

```mermaid
flowchart LR
  M0[Local foundation] --> M1[CSV reliability]
  M1 --> M2[PDF ingestion]
  M2 --> M3[OCR & scanned PDFs]
  M3 --> M4[Categorization & Dashboard]
  M4 --> M5[Double-entry ledger]
  M5 --> M6[Portfolio & tax]
  M6 --> M7[Production hardening]
```

Roadmap governance
- Each milestone requires a documented acceptance checklist in docs/08-reports and an ADR for any breaking architectural change.
- Scope creep policy: any scope additions during a milestone must be approved by product and engineering leads and captured in an ADR if they alter system boundaries.

