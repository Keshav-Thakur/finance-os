# ADR 0003 — PDF statement support

Status: Accepted

Context
- Many users receive bank statements only as PDFs (text-based or scanned images). Production-grade support for PDFs is essential for adoption in India.
- Parsing PDFs introduces complexity: heterogeneous layouts, wrapped descriptions, scanned pages requiring OCR, and password-protected documents.

Decision
- Implement a PDF ingestion pipeline with the following characteristics:
  1. Classification: detect text-based vs scanned PDFs
  2. Primary extraction: pdfplumber/pypdf for text-based PDFs
  3. OCR fallback: Tesseract (local) or configurable cloud OCR for scanned PDFs
  4. Vendor detection & presets: heuristic rules with a seeded configuration file
  5. Parser outputs: normalized rows with {row_hash, parser_confidence, raw_snippet}
  6. Preview: require explicit user review and confirm before persistence

Operational constraints
- Password-protected PDFs: accept password transiently for extraction; NEVER persist or log passwords
- Low-confidence rows: surfaced in UI with prominent warnings; bulk confirm can be disabled when low-confidence ratio exceeds configurable threshold

Consequences
- Increased parser complexity and operational surface area (OCR workers, vendor presets)
- Security requirements: PII redaction in logs, transient password handling, configurable document retention

Acceptance criteria
- Parser returns rows with row_hash and parser_confidence for a set of structural PDF fixtures
- Preview UI surfaces low-confidence rows and allows inline edits
- Idempotency tests for PDF flow pass (no duplicate persisted transactions for same row_hash)

Rollout guidance
- Phased rollout: start with text-PDF support behind a feature flag in dev and staging, collect metrics on low_confidence_rows_total and parse_errors_total
- Enable OCR pipeline gradually, monitor OCR job queue length and average OCR duration
- Provide a migration path for parser updates: record parser_version in ingest_job and support reparse for specific jobs

Monitoring & metrics
- Important metrics: parse_duration_seconds, low_confidence_rows_total, parse_errors_total, ocr_jobs_in_flight
- Alerts: high rate of parse_errors or spikes in low_confidence_rows_total after parser updates

Testing
- Structural fixtures: use PDFs that exercise table wrapping, debit/credit columns, and password-protected behavior (without real data)
- Integration: end-to-end upload->preview->confirm with idempotency checks
- Performance: sample 2–6 page text PDFs and measure median parse_duration

Alternatives considered
- Delay PDF support until CSV is fully hardened: rejected due to real-user expectations
- Outsource OCR to a cloud provider by default: rejected for privacy-first principle; make cloud OCR optional and opt-in

