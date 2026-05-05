Finance-OS — Task Breakdown (epics, tasks, descriptions, reviewers)

Epic: Data Ingestion & Normalization
- Task: Inventory sources and adapters
  - Description: Catalog required data sources (exchange feeds, custodian exports, FX rates) and map to target schema.
  - Acceptance: Source matrix + sample files available in sessions folder.
  - Reviewer: Data Engineer + Senior Agent

- Task: Implement CSV adapter + validator
  - Description: Build reusable CSV adapter that validates schema, emits normalized MarketEvents and InstrumentDefinitions.
  - Acceptance: Unit tests + sample ingestion pipeline + sample normalized output
  - Reviewer: Data Engineer

Epic: Ledger & Accounting
- Task: Design ledger schema
  - Description: Double-entry ledger model, event relationships, and snapshot semantics.
  - Acceptance: ERD and migration scripts; reconciliation test passes on sample dataset.
  - Reviewer: Backend Agent + Senior Agent

- Task: Implement ledger microservice
  - Description: CRUD + ledger posting API + idempotency and replay-safe semantics.
  - Acceptance: Integration tests and API OpenAPI docs.
  - Reviewer: Backend Agent

Epic: Portfolio Valuation & Risk
- Task: Valuation engine (batch)
  - Description: Implement valuation service that computes NAV, PnL, exposures given normalized market data.
  - Acceptance: Valuation unit tests and performance baseline.
  - Reviewer: Backend Agent + QA

Epic: Backtesting Engine
- Task: Reproducible runner
  - Description: Deterministic backtest runner with immutable input snapshot and run metadata recorded in sessions.
  - Acceptance: Reproducibility tests using archived snapshot + seed
  - Reviewer: Senior Agent

Epic: API + UI
- Task: OpenAPI for valuations & positions
  - Description: Draft endpoints and examples for portfolio queries and valuations.
  - Acceptance: OpenAPI spec + mock server
  - Reviewer: Backend Agent + Frontend Agent

Epic: CI/CD & Governance
- Task: CI gating & senior-review enforce
  - Description: Implement CI job that blocks merges to main unless a senior-review approval label is present; store session artifact references in PR.
  - Acceptance: CI pipeline test, example PR showing gating behavior.
  - Reviewer: DevOps Agent + Senior Agent

Cross-cutting tasks
- Security scan integration, observability dashboards, runbooks, release notes.

Prioritization & Assignment
- Start with Data Ingestion, Ledger, Valuation (MVP).
- Assign owners in the session todos table and tag each todo with reviewer and priority.

Review expectations
- All PRs must include session-state link with generated artifacts and reviewer checklist.
- Senior Agent has final sign-off for all main merges.

Notes
- Convert these tasks into SQL todos to track progress and dependencies.
