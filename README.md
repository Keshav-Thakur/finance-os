# finance-os

finance-os is a local-first personal finance operating system designed for India-first users and privacy-conscious workflows. It converts raw bank statements (CSV and PDF) into normalized, auditable transactions using a preview-and-confirm import model and deterministic idempotency.

Contents
- What finance-os is and why it exists
- Current status and constraints
- Core capabilities and scope
- PDF + CSV ingestion strategy
- Local development quickstart
- Operational conventions (DB port, migration expectations)
- Security & privacy highlights
- Contribution and documentation map

What this project does
finance-os provides a clear single source of truth for financial transactions by:
- Extracting rows from bank statements (CSV or PDF)
- Normalizing fields (date, amount, description, vendor)
- Producing a parser-supplied row_hash and parser_confidence for each row
- Allowing users to review, edit, and explicitly confirm imports
- Persisting transactions with source provenance and idempotency guarantees

India-first positioning
- Handles common Indian bank layouts and export quirks
- Uses INR numeric precision conventions (8 decimal places when needed)
- Supports Apr–Mar fiscal considerations for reporting

Current project status (truth)
- Sprint 2 completed and accepted with follow-ups: CSV import → preview → confirm → DB persistence. Integration tests and dashboard endpoint implemented.
- Documentation Acceptance Phase: focused rework of a critical set of docs; re-audit in progress.
- Sprint 3 (PDF ingestion) is gated on docs acceptance.

Core capabilities (summary)
- CSV and PDF ingestion with a parser pipeline
- Preview UI that surfaces parser_confidence and raw snippets
- Deterministic row hashing (row_hash) and idempotent persistence (transactions.source_row_hash)
- Transactions API and a developer dashboard endpoint
- Local-first developer experience with Postgres on host port 5433

Architecture snapshot (Mermaid)

```mermaid
flowchart LR
  U[User] --> F[Frontend]
  F --> B[Backend]
  B --> P[Parser Service]
  B --> DB[(Postgres)]
  P --> OCR[OCR Worker]
```

Operational highlights
- Parser_version recorded on each ingest_job for reproducible parsing
- Preview insert enforces UNIQUE(job_id,row_hash); persisted transactions enforce UNIQUE(source_row_hash)
- Parser_confidence surfaced to the user; low-confidence rows block bulk confirm by default

No dummy data policy
- Documentation and examples must NOT include real or synthetic financial data.
- Examples should be structural (field shapes, JSON examples with placeholder tokens) only.

Security & privacy highlights
- Prefer local processing; do not send raw statements to third-party services by default
- Password-protected PDFs: accept password transiently for extraction; never persist passwords or log them
- PII redaction: logs must mask account numbers and national identifiers (PAN/Aadhaar patterns)
- Default document retention: configurable, suggested default 7 days (environment variable)

Quick operational commands
- Start a local Postgres for dev: docker run --name finance-postgres -e POSTGRES_PASSWORD=postgres -p 5433:5432 -d postgres:15
- Create local DB/user: psql -h 127.0.0.1 -p 5433 -U postgres
  - CREATE USER financeuser WITH PASSWORD 'financepass'; CREATE DATABASE finance_os OWNER financeuser;

Developer quickstart (local)
1. Backend
   cd services/backend
   npm ci
   export DATABASE_URL=postgresql://financeuser:financepass@127.0.0.1:5433/finance_os
   npm test   # run unit & integration tests
   node src/index.js

2. Parser service (optional local)
   cd services/data
   python3 -m venv .venv && . .venv/bin/activate
   pip install -r requirements.txt
   # run parser in local dev mode (see services/data/README)

3. Frontend
   cd services/frontend
   npm ci
   npm run dev

Testing matrix
- Backend: mocha + supertest for API integration and idempotency tests
- Parser/data: pytest for extraction, classification, and normalization
- Frontend: Playwright E2E for upload->preview->confirm flows

Operational conventions
- Database URL default: postgresql://financeuser:financepass@127.0.0.1:5433/finance_os
- Backend default port: 4000
- Migrations should be idempotent and include role provisioning checks
- No production claims: local-first development; production hardening is a later milestone

Limitations and follow-ups
- Double-entry ledger and account-aware dedupe remain follow-ups (planned)
- Vendor preset coverage is limited; adding bank-specific presets is part of Sprint 3
- OCR and scanned PDF coverage are incremental (M3)

Acceptance & next steps
- Run focused docs acceptance re-audit; allow one final rework pass per failing doc
- On PASS: begin Sprint 3 (PDF ingestion) implementation with M2 minimal scope

Contacts & ownership
- Product: product-owner@example.local
- Engineering: eng-lead@example.local
- Data/Parser: parser-owner@example.local

Contribution & docs map
- Primary docs live in /docs — follow the Documentation Acceptance Phase guidance before expanding further
- Session artifacts and audit logs are persisted under ~/.copilot/session-state/.../finance-os-sessions

Acknowledgements
- Documentation structured by the Documentation Acceptance Phase and reviewed by the senior agent

If something is unclear or missing in this README, open a session artifact under finance-os-sessions for traceability.
