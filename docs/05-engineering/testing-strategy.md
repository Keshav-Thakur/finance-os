Testing strategy

- Unit tests for parsers and normalization
- Integration tests for import/confirm flow (supertest/mocha)
- Data tests: pytest for parsers
- E2E: Playwright for upload->preview->confirm flow
- Migration tests: apply migrations against a disposable Postgres instance on port 5433
