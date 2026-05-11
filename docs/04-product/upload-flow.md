Upload flow

- User selects file(s) and vendor (optional)
- For PDFs, optionally supply password
- Frontend posts file to backend /api/v1/imports/csv
- Backend coordinates parser and stores ingest_job + ingest_rows
- User reviews preview and confirms
- Backend persists transactions and ledger entries
