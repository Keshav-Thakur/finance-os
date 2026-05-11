Finance-OS — One Pager

Executive summary
finance-os is a privacy-first, India-focused personal finance operating system (PFOS) that ingests bank statements (CSV and PDF), normalizes transactions, enforces idempotency, and provides auditable persistence for downstream ledgers and analytics. It targets local-first developer workflows while allowing optional production-grade deployments.

Who this serves
- Individuals and households seeking a privacy-preserving personal finance tool
- Accountants and small financial advisors requiring auditable imports and exports
- Engineers and integrators building finance automations or analytics on bank data
- Open-source contributors and maintainers focusing on data privacy and verifiable parsing

Why India-first
- Indian banking exports vary widely across banks and aggregators; many users rely on PDF statements
- Features like multi-language descriptions, varied date formats, and scanned statements are common
- Local regulatory and tax workflows (GST / income tax) influence roadmap priorities

Value proposition
- Local-first control: users can run the system locally with minimal cloud dependency
- Auditability: every persisted transaction links back to a parser-supplied row_hash and job metadata
- Privacy-first: no dummy data in docs; passwords handled transiently; PII redaction enforced in logs

How it works (high level)
1. User uploads CSV or PDF via frontend
2. Backend delegates parsing to the parser service (text-first), records parser_version
3. Preview returned with normalized rows, parser_confidence, and raw_snippet
4. User reviews and confirms; backend persists transactions using idempotency guarantees

Core capabilities
- PDF and CSV ingestion with a text-first extraction strategy and OCR fallback
- Deterministic row hashing (row_hash) and parser_confidence to enable idempotent, auditable imports
- Preview UI that surfaces raw_snippet and confidence, with inline edit and per-row acceptance
- Persisted transactions with audit metadata (parser_version, job_id, source_row_hash)

Current state (truth)
- CSV import -> preview -> confirm -> persisted transactions: implemented and tested (Sprint 2)
- Idempotency model present at preview and persistence layers
- Dashboard endpoint and transactions API available locally
- Documentation Acceptance Phase: critical docs under final rework

Target state (next milestones)
- M2: reliable text-PDF parsing and preview; M3: OCR for scanned PDFs; M5: double-entry ledger and reconciliation
- Stable parser contract (row_hash + parser_confidence) and observability for parse operations

Key risks & mitigations
- Heterogeneous PDF layouts: mitigate via vendor-presets and robust heuristics; flag low-confidence rows for review
- PII leakage: enforce docs policy (ADR-0005), redact logs, and limit raw upload retention
- Migration risks: create concurrent index strategies and tested rollback runbooks

Acceptance & constraints
- No dummy or realistic financial data in docs, examples, or public fixtures
- Passwords for protected PDFs are accepted transiently for parsing and never persisted or logged
- Local dev default: Postgres on 127.0.0.1:5433; backend on port 4000

Quickstart (local)
- Start Postgres: docker run --name finance-postgres -e POSTGRES_PASSWORD=postgres -p 5433:5432 -d postgres:15
- Create DB & user (local):
  - docker exec -it finance-postgres psql -U postgres -c "CREATE USER financeuser WITH PASSWORD 'financepass'; CREATE DATABASE finance_os OWNER financeuser;"
- Set env: DATABASE_URL=postgresql://financeuser:financepass@127.0.0.1:5433/finance_os
- Start backend: npm install && npm run dev (see docs/05-engineering/local-development.md)

Stakeholders & contacts
- Product: product-owner@example.local
- Engineering: eng-lead@example.local
- Data/parser: parser-owner@example.local

How to use this doc
- This one-pager is intended for quick stakeholder briefings. For engineers, follow links to DRD, pdf-ingestion, and architecture docs for implementation and acceptance details.

Notes
- All examples in the project use structural placeholders (e.g., {date}, {amount}, {vendor}). Screenshots or local-demo fixtures must be clearly labeled and stored outside docs/ per ADR-0005.

```mermaid
flowchart LR
  U[User] --> F[Frontend]
  F --> B[Backend API]
  B --> P[Parser]
  P --> OCR[OCR Worker]
  B --> DB[(Postgres)]
```

Last updated: 2026-05-06 (docs acceptance pass)
