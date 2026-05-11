Ingestion architecture

- Data service (Python) exposes a parse endpoint: accepts PDF or CSV, returns structured rows and metadata including row_hash and confidence.
- For PDFs: pipeline chooses text-extraction or OCR based on PDF type.
- Backend coordinates parsing and stores ingest_rows; heavy tasks can be queued to workers.