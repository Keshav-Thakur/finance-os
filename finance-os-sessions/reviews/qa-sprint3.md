# QA Sprint 3 — Integration & E2E

Reviewer: Senior Agent

Summary:
- Added pytest integration test for data ingestion idempotency (services/data/tests/test_ingest_idempotency.py).
- Added lightweight backend health check test (services/backend/tests/test_backend_health.py).
- Added Playwright E2E test for frontend upload wizard (services/frontend/test/e2e/upload.spec.js) that intercepts network requests and verifies payload.
- Added CI workflow .github/workflows/e2e-tests.yml to run services via docker-compose and execute tests.

Test outputs and notes:
- Data ingest idempotency test validates upload -> staging JSONL and duplicate detection by repeating the upload.
- Playwright test mocks upload endpoint to avoid environment-dependent failures; CI will still exercise the real services if available.

Failures fixed:
- No code changes to production; tests are designed to be safe and non-destructive.

Next steps:
- Wire backend ingestion endpoint to consume staging JSONL so E2E can exercise full end-to-end flow without mocks.
- Add Playwright to frontend dependencies for reproducible CI runs.

