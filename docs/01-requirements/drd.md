Design Requirements Document (DRD) — finance-os

Version: 0.2
Last updated: 2026-05-06
Owner: Product / Arch

1. Executive summary
This DRD defines the requirements to move finance-os from a validated local prototype (Sprint 2) to a professionally documented product foundation ready for Sprint 3 (PDF ingestion). Key goals are deterministic ingestion from CSV and PDF statements, strong idempotency guarantees, clear preview/confirm UX, auditable persistence, and a documented migration path toward a double-entry ledger.

2. Background and context
Bank statements are the canonical source of transaction data. In India, statement formats vary widely and often arrive as PDFs (text and scanned). Finance-os must extract transactions reliably, allow user review, and persist authoritative transactions with audit trails. Sprint 2 implemented CSV import, DB persistence, idempotency fixes, and a dashboard prototype. This DRD captures the functional and non-functional requirements for the next stage.

3. Goals
- G-001: Reliable extraction from CSV and PDF (text & scanned)
- G-002: Deterministic row hashing and idempotent confirm
- G-003: Preview-first UX with confidence indicators
- G-004: Auditability and persistence with metadata
- G-005: Clear acceptance criteria, automated tests, and no dummy financial data

4. Non-goals (scope boundaries)
- NG-001: Full double-entry ledger is out of scope for Sprint 3 (planned later)
- NG-002: Production SaaS hardening (TLS, KMS, multi-tenant auth) — for future sprints
- NG-003: Investment-grade reconciliation tools (deferred)

5. Personas (high-level)
- P-001 Individual user: uploads statements occasionally, expects trustworthy imports and simple dashboard
- P-002 Accountant / bookkeeper: bulk imports, needs audit trail and export
- P-003 Power user: wants local exports, advanced filters and reliability

6. User journeys (summary)
- UJ-001: Quick import — CSV/PDF upload → preview → confirm → transaction appears in /transactions
- UJ-002: Deep review — PDF upload → parser suggests rows with confidence → user edits low-confidence rows → confirm
- UJ-003: Re-import safety — re-upload same file or same row → preview shows duplicate and confirm skips duplicate transaction

7. Functional requirements (FR-xxx)
Each FR is testable. IDs are stable and referenced by tests and ADRs.

FR-001 — Upload endpoint
- Description: Backend accepts CSV or PDF uploads (multipart/form-data or JSON with parsed rows). Returns ingest_job id and initial parse status.
- Inputs: file (or rows), optional vendor, optional password (transient)
- Outputs: { job_id, rows: N, written: M, duplicates: K, status }
- Acceptance: HTTP 200 with job_id; job persisted to ingest_jobs when DB available.

FR-002 — Parser API contract
- Description: Parser returns normalized rows with fields: { date, description, amount, currency, vendor, row_hash, parser_confidence, raw_snippet }
- Acceptance: Each row contains row_hash and parser_confidence (0-100).

FR-003 — Preview insert
- Description: Backend inserts ingest_rows using ON CONFLICT (job_id, row_hash) DO NOTHING
- Acceptance: Re-upload of same row in same job is deduped; second job with same row still inserts preview row.

FR-004 — Confirm flow
- Description: POST /api/v1/imports/:id/confirm persists transactions for rows not yet linked to transactions. For each ingest_row, check transactions WHERE source_row_hash = row_hash — if exists, link and skip; else insert transaction and ledger entries and link.
- Acceptance: Confirm returns {status:'imported', inserted:X, skipped:Y}. Repeating confirm for same job results in inserted:0, skipped:n.

FR-005 — Transactions API
- Description: GET /api/v1/transactions supports pagination, filtering by date range and account, and returns metadata and ledger info.
- Acceptance: returns {count, rows[]} and supports ?limit=&offset= or cursor-based paging.

FR-006 — Dashboard API
- Description: GET /api/v1/dashboard returns a JSON summary with recent transactions (DB-backed), summary metrics, and action items.
- Acceptance: returns currency, summary (netWorth, sources), recentTransactions array, and meta.recentTransactionsSource.

FR-007 — Deterministic row hashing
- Description: Documented algorithm used by parser and backend to compute row_hash from key fields (date, normalized amount, normalized vendor, canonicalized description). Parser-provided row_hash is authoritative.
- Acceptance: Tests reproduce row_hash for canonical inputs.

FR-008 — Parser confidence surface
- Description: Each row includes parser_confidence; frontend shows warnings for low-confidence rows and requires explicit user correction before confirm.
- Acceptance: UI exposes confidence and blocks auto-confirm of rows below configurable threshold.

FR-009 — Password-protected PDFs
- Description: Support optional password field with transient use for extraction and immediate discard; never stored.
- Acceptance: Parser accepts password parameter and returns a clear error on wrong password without storing it.

FR-010 — Error reporting
- Description: Parser and backend produce structured error reasons for rows that fail extraction (e.g., "table_not_found", "ocr_low_confidence").
- Acceptance: Errors included in row metadata and presented in preview UI.

FR-011 — Vendor/bank presets
- Description: Maintain vendor presets for known banks to speed parsing (column mapping, layout heuristics).
- Acceptance: Admin or config contains preset definitions and parser uses them when vendor detected.

FR-012 — Preview editing
- Description: Frontend allows inline editing of parsed rows (date, description, amount) before confirm.
- Acceptance: Edited values are persisted into ingest_rows.normalized_data prior to confirm.

FR-013 — Audit trail
- Description: Keep raw_data and normalized_data in transaction.metadata; record user_id and operation timestamps for auditability.
- Acceptance: Each persisted transaction includes metadata.raw and metadata.parser_version.

FR-014 — Duplicate handling across accounts
- Description: Current model: transactions.source_row_hash unique global; future enhancement: account-aware uniqueness (UNIQUE(account_id, source_row_hash)).
- Acceptance: Documented behavior and migration path in ADRs.

PDF-specific functional requirements (PDF-xxx)
PDF-001 — PDF classification
- Description: Quickly classify an uploaded PDF as text-based or scanned (image-based) and detect page count.
- Acceptance: Parser returns { type: 'text'|'scanned', pages: N }

PDF-002 — Text PDF extraction
- Description: For text PDFs, use pdfplumber/pypdf to extract tables and textual regions, mapping to rows.
- Acceptance: Extracted tables include header detection and column mapping suggestions.

PDF-003 — Scanned PDF OCR
- Description: For scanned PDFs, run OCR (Tesseract or cloud) with page-level confidence; apply table detection on OCR output.
- Acceptance: parser_confidence reflects OCR quality.

PDF-004 — Statement metadata detection
- Description: Detect statement period, account number patterns (redacted in UI), and bank name when possible.
- Acceptance: metadata fields present in job and preview UI.

PDF-005 — Wrapped descriptions
- Description: Support multi-line transaction descriptions that wrap within table cells; reconstruct full description.
- Acceptance: Normalized description assembled and raw_snippet contains original cell text.

PDF-006 — Debit/Credit column handling
- Description: Support both single signed-amount column and separate debit/credit columns.
- Acceptance: Normalized amount reflects signed value; parser_confidence notes ambiguous rows.

PDF-007 — Password handling
- Description: Accept password for extraction; never persist password.
- Acceptance: password is only used in-memory and not logged.

PDF-008 — Confidence scoring
- Description: Define confidence algorithm combining table extraction success, OCR confidence, and layout match scores.
- Acceptance: confidence numeric 0-100 on each row and in job summary.

PDF-009 — Bank/vendor presets and fallback mapping
- Description: Use known layout presets when vendor detected; otherwise fall back to column-matching heuristics with user mapping UI.
- Acceptance: parser returns suggested mapping with matchScore.

PDF-010 — Scanned fallback policy
- Description: For low-confidence scanned PDFs, surface strong warnings and require explicit user verification for each low-confidence row.
- Acceptance: UI blocks batch confirm when a configurable share of rows are below threshold.

8. Non-functional requirements (NFR-xxx)
NFR-001 — Performance
- Target: local parse time under 10s for typical 2-page statements (text); OCR paths may be longer but should be configurable.

NFR-002 — Precision
- Preserve at least 8 decimal places for INR and store amounts as numeric types.

NFR-003 — Availability (local)
- Backend should run on developer machine with documented start commands; tests run against local Postgres on port 5433.

NFR-004 — Security
- Passwords not persisted; logs redacted for PII; in production enforce TLS and secrets manager.

NFR-005 — Testability
- Each FR must be covered by unit/integration/E2E tests as appropriate.

NFR-006 — Observability
- Emit metrics for ingestion_count, parse_failures, confirm_success, duplicate_skips.

NFR-007 — Privacy
- No dummy data in docs or examples; any example must be structural (no real-looking transactions).

9. Data and schema requirements
- Store raw_data (original extracted row), normalized_data, parser_confidence, and parser_version
- Row hashing algorithm: canonical JSON of {date, normalized_amount, vendor_canonical, normalized_description} hashed with SHA-256 — document exact serialization order in engineering docs
- Indexes: UNIQUE(job_id, row_hash) on ingest_rows; UNIQUE(source_row_hash) on transactions (partial where not null)

10. Security & privacy (SEC-xxx)
SEC-001 — Password handling
- Passwords accepted for PDF extraction but never stored; limit retries and sanitize logs.

SEC-002 — PII minimization
- Store only minimal account identifiers (last 4 digits) where possible; redact PAN/Aadhaar identifiers if detected in parsing.

SEC-003 — Access control (production)
- Role-based access for finance operations; ensure migration scripts create required roles or fail early with clear instructions.

SEC-004 — File retention
- Default: keep PDF uploads for N days (configurable, default 7) and archive or delete per policy; document retention settings.

SEC-005 — Audit logging
- Record user actions (upload, edit, confirm) with timestamps and user_id; store metadata but avoid storing raw passwords.

11. Testing strategy
Unit tests
- Parser unit tests for date parsing, amount normalization, vendor normalization and row_hash generation.
Integration tests
- import-confirm-idempotency test covering same-job duplicate handling and cross-job duplicate behavior
E2E tests
- Playwright tests: upload->preview->confirm->transactions
PDF tests
- Test fixtures for text-based PDFs and synthetic OCR outputs (structure-only) — no real bank data

12. Observability & metrics
- Metrics: ingestion_requests_total, ingestion_success_total, parse_failures_total, confirm_inserted_total, confirm_skipped_total
- Traces: instrument parse and confirm flow with timing
- Logs: structured JSON logs for parsing results (mask PII)

13. Rollout & migration
- Documentation quality gate must be passed before Sprint 3 implementation
- Migration 006 already applied locally; ensure migrations include role provisioning checks and smoke tests
- Migration strategy: small, idempotent migrations with rollback steps documented in migration-strategy.md

14. Dependencies
- pdfplumber/pypdf (text extraction)
- Tesseract OCR (or cloud OCR) for scanned PDFs
- Python for parser service; Node/Express for backend; Postgres for storage

15. Risks
- R-001 OCR accuracy for scanned PDFs causing high manual work
- R-002 Bank layout variations requiring maintenance effort
- R-003 Migration failures due to missing DB roles
- R-004 Parser and backend row_hash mismatch if normalization diverges

Mitigations
- Surface parser_confidence and require manual review for low-confidence rows
- Maintain vendor presets and small set of maintainers to update layouts
- Add migration smoke tests and idempotent role creation in migrations
- Lock and document hashing algorithm and normalization pipeline

16. Open questions
- Q-001: Parser service deployment model — embedded process vs separate microservice? (decide in ADR)
- Q-002: Default retention policy for uploaded PDFs and raw data
- Q-003: Thresholds for parser_confidence to block confirm in UI

17. Acceptance criteria and verification plan
Docs acceptance (must be complete before Sprint 3):
- DRD contains numbered FR/NFR/SEC/PDF requirements and clear acceptance tests (this document)
- Architecture docs include mermaid diagrams covering upload→parse→confirm and ERD

Implementation acceptance (Sprint 3):
- FR-001..FR-005 and PDF-001..PDF-006 implemented and covered by automated tests
- Integration tests demonstrate idempotency across jobs
- E2E confirms upload->preview->confirm path with no dummy data

18. Current state vs target state
Current state
- CSV import + DB persistence implemented and tested locally
- Dashboard endpoint present but prototype-grade
- Single-entry ledger in place

Target state (after Sprint 3 and follow-ups)
- Robust PDF ingestion with text extraction and OCR fallback
- Parser_confidence-driven UX and preview editing
- Double-entry ledger planned for Sprint 4
- Migration hardening and operational runbooks

19. Appendix: API contract snippets (structural only)
POST /api/v1/imports/csv
- Request (multipart or JSON): { file?, rows?, bank?, filename?, password? }
- Response: { job_id: UUID, rows: number, written: number, duplicates: number, status: 'staged' }

POST /api/v1/imports/:id/confirm
- Request: {}
- Response: { status: 'imported', inserted: number, skipped: number }

GET /api/v1/dashboard
- Response: { currency: 'INR', summary: {...}, recentTransactions: [...], meta: { recentTransactionsSource: 'db' } }

20. Sign-off
- Product owner: __________
- Architect: __________
- Date: __________



