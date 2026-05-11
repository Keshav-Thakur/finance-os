CSV ingestion

- Accept CSVs from banks and exports
- Parse with configurable column mappings and vendor presets
- Normalize date and amount fields; compute row_hash
- Insert ingest_rows with ON CONFLICT (job_id,row_hash) DO NOTHING
- Preview and confirm as with PDFs
