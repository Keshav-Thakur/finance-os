API contracts

- POST /api/v1/imports/csv: accepts JSON { rows: [...], bank?, filename?, password? }
- GET /api/v1/imports/:id: returns { job_id, job, rows }
- POST /api/v1/imports/:id/confirm: persists transactions -> { status, inserted, skipped }
- GET /api/v1/transactions: { count, rows }
- GET /api/v1/dashboard: { currency, summary, recentTransactions, actionItems, meta }

Document backward-compatible changes in ADRs.