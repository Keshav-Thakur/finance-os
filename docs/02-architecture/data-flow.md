Data flow

- Upload -> parse -> normalize -> preview -> confirm -> persist
- Row hashing: deterministic JSON of key fields used for source_row_hash
- Idempotency points: preview (job_id,row_hash), persistence (transactions.source_row_hash)
- Observability: ingestion metrics, parser confidence scores, extraction errors