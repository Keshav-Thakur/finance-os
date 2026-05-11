# PDF ingestion — specification and acceptance

Purpose
- Treat bank PDFs as first-class inputs. Provide robust extraction (text-first), an OCR fallback, deterministic normalization, confidence scoring, and a safe preview-confirm persistence model that preserves privacy.

Scope and constraints
- Supported: text-based PDFs (preferred), scanned PDFs via OCR fallback
- Password-protected PDFs supported with transient password use (never persisted)
- No sample or synthetic financial rows in docs or tests — use structural fixtures only

Pipeline overview (expanded)
1) Upload & initial metadata
   - Endpoint accepts multipart/form-data: file, optional vendor_hint, optional password (transient)
   - Capture metadata: filename, size, mime-type, detection result, uploader_id
   - Record parser_version and client_user_agent in job metadata

2) Classification
   - Heuristics: attempt text extraction; if extractable text length > threshold, treat as text-PDF
   - Scanned PDFs: low/no extractable text -> hand off to OCR (sync for small docs, async for large)
   - Provide explicit classification flags in job_meta: {is_text_pdf, requires_ocr}

3) Vendor/source detection
   - Fast heuristics: header regex, presence of known keywords, column patterns
   - Fallback: vendor-presets + fuzzy matching; if uncertain, vendor_hint=null and rely on heuristic mapping

4) Extraction
   - Text PDFs: pdfplumber/pypdf for table detection and extraction; prefer page-level table detection for robust grouping
   - Scanned PDFs: per-page OCR (Tesseract or cloud) then table detection; perform language detection where possible
   - Ensure per-row raw_snippet (context lines) are returned for preview and audit

5) Post-processing & normalization
   - Dates normalized to ISO-8601; support Indian formats (DD-MM-YYYY, DD/MM/YYYY)
   - Amounts parsed into signed numeric (NUMERIC(18,8)); handle separators and currency symbols
   - Wrapped descriptions reconstructed: merge continuation lines using heuristics and vendor-presets
   - Debit/credit columns normalized to signed amount; handle separate debit/credit columns and sign inference

6) Confidence scoring
   - Components: table_score, ocr_confidence_avg, vendor_match_score, parse_field_success_rate
   - parser_confidence returned per-row (0.0–1.0) and an aggregated job_confidence
   - Flag low-confidence rows for mandatory review; expose configurable thresholds per deployment

7) Row hashing
   - Parser should compute canonical row_hash following DB canonicalization rules (date, amount, vendor, description)
   - Backend validates row_hash format and records parser_version; recomputation allowed for verification but parser-supplied value is authoritative

8) Preview
   - Return rows with normalized fields, row_hash, parser_confidence, and raw_snippet
   - UI must allow inline edit, row-level acceptance/rejection, and show provenance (parser_version + vendor_hint)
   - Preview payload includes job-level metadata: {job_id, overall_confidence, low_confidence_count}

9) Confirm & persist
   - Backend persists ingest_rows with UNIQUE(job_id,row_hash)
   - On confirm, transactions are created referencing source_row_hash and enforcing persistence uniqueness; ledger entries created per ADR

API contract (sketch)
- POST /api/v1/parse/pdf -> { job_meta, rows: [{row_index,row_hash,parser_confidence,normalized,raw_snippet}] }
- POST /api/v1/imports -> starts job + returns job_id and preview
- POST /api/v1/imports/:id/confirm -> persists transactions

Mermaid: simplified PDF parse sequence

```mermaid
sequenceDiagram
  participant U as User
  participant F as Frontend
  participant B as Backend
  participant P as Parser
  participant O as OCR

  U->>F: upload PDF (optional password)
  F->>B: POST /api/v1/imports
  B->>P: /parse -> detect text vs scanned
  alt text-based
    P-->>B: parsed rows
  else scanned
    P->>O: OCR request
    O-->>P: OCR text
    P-->>B: parsed rows (lower confidence)
  end
  B->>DB: create ingest_job + ingest_rows
  B-->>F: preview
```

Failure modes and handling
- Wrong password: return 401-like parse error; do not persist password
- OCR failure: return rows with low parser_confidence and explicit warning
- Ambiguous tables: mark rows as low confidence and require manual edits
- Large PDFs: timeouts & incremental parsing (stream pages) recommended
- Mis-classification: if a text-PDF is misclassified as scanned, surface a suggestion to retry with OCR disabled/enabled

Security & privacy
- Passwords: accepted only for immediate parsing; not logged or persisted
- Retention: default 7-day retention for uploaded PDFs; configurable via env var
- PII: redact account numbers and national IDs in logs; store raw_data only in encrypted storage in production
- Data minimization: avoid storing full-page OCR output unless necessary; prefer per-row raw_snippet

Vendor presets & mapping
- Vendor presets: configuration files describing table patterns, header regexes, and column mapping hints. Seeded config MUST NOT contain real account data.
- Mapping strategy: attempt preset match; if match confidence high, apply column mapping; otherwise fall back to heuristic extraction

Preview UI guidelines
- Show parser_confidence with color-coded badges (green/yellow/red)
- Show raw_snippet for context; allow inline edits and bulk actions
- Disable bulk confirm if low_confidence_count / total_rows > configurable threshold
- Provide per-row "re-run parsing" action that opens an editor to correct columns and recompute row_hash locally

Testing strategy
- Unit: classification heuristics, table extraction edge cases, wrapping heuristics
- Integration: structural PDF fixtures (no real bank rows) validating parser output shape and row_hash stability
- E2E: upload->preview->confirm flows, low-confidence gating, idempotency tests
- Performance: measure parse time for 2–6 page PDFs on dev machine and add regression tests

Monitoring & observability
- Metrics: parse_duration_seconds, ocr_duration_seconds, low_confidence_rows_total, parse_errors_total
- Logs: structured JSON with parser_version and job_id; PII redaction applied
- Alerts: high parse_errors_total or increase in low_confidence_rows_total after parser updates

Operational notes
- Start with text-PDF support in Sprint 3. If OCR required, queue OCR work to a worker process and surface interim results.
- Performance target: 2–4 page text PDFs parse under 10s on developer machine; scanned PDFs depend on OCR engine

Open engineering decisions
- OCR engine: Tesseract for open-source local dev; allow cloud OCR providers in production integrations
- Parser deployment: subprocess for dev, microservice for multi-tenant / production (ADR pending)
- Parser configuration: expose weights for confidence components as runtime configuration to tune vendor presets

API examples (structural placeholders)
- Parse response (POST /api/v1/parse/pdf)
  {
    "job_meta": { "job_id": "jid_123", "parser_version": "v1.2.0", "is_text_pdf": true },
    "rows": [
      { "row_index": 0, "row_hash": "<sha256>", "parser_confidence": 0.92, "normalized": { "date": "{date}", "amount": "{amount}", "currency": "INR", "vendor": "{vendor}", "description": "{description}" }, "raw_snippet": "{raw_snippet}" }
    ]
  }

Confidence formula (recommended starting weights)
- score = 0.5*table_score + 0.3*ocr_confidence + 0.2*vendor_match_score
- We recommend recording component scores separately for diagnostics and allowing ops to tune weights per deployment

Test matrix (structural fixtures only)
- Text PDFs: 1-page, 2-page, 4-page with multi-line descriptions
- Scanned PDFs: 1-page scanned, 3-page scanned (OCR path)
- Password-protected: correct password, wrong password, missing password
- Edge cases: multiple tables on a page; debit/credit separate columns; wrapped rows

Developer debugging tips
- To reproduce parsing issues: run parser locally with --verbose --sample-pages N and inspect per-row raw_snippet
- To test vendor-presets: create a vendor preset file under design/vendor-presets.yaml and run the parser with --vendor-presets=path
- To compare parser versions: use admin reparse endpoint and compare low_confidence_rows_total and row_hash diffs

Retention and configuration sample
- ENV: PDF_UPLOAD_RETENTION_DAYS=7
- Production guidance: store encrypted copies in object storage with lifecycle rules and audit access via IAM

Security checklist (developer)
- Never log raw PDFs or passwords
- Mask PII in logs and only store per-row raw_snippet with redaction applied
- Enforce TLS in production and rotate keys via a secrets manager

