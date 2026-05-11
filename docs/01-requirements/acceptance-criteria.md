Acceptance Criteria

Sprint-level acceptance must include automated tests and manual verification:
- Migration 006 applied
- POST /imports/csv creates preview rows
- POST /imports/:id/confirm persists transactions
- Confirm repeated is idempotent
- Second job with same row previews and confirm skips existing transaction
- GET /transactions and GET /dashboard return persisted, DB-backed results
- No dummy data introduced