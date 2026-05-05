Session: Parser rewrite for Sprint2
Date: 2026-05-03
Reviewer: Backend Engineer

Summary:
- Implemented parser improvements to fully load design/vendor-mappings.yaml and support mapping_name.
- Added configurable header skip, debit/credit handling, parse_amount with sign and currency detection, and deterministic row_hash.
- Ensured ingest idempotency by writing ingest_jobs metadata to staging and skipping duplicate row_hash during ingestion.

Files changed/added:
- services/data/parser.py (rewritten)
- services/data/ingest.py (idempotency + metadata)
- services/data/samples/hdfc.csv
- services/data/samples/icici.csv
- services/data/tests/test_parser_hdfc_icici.py

Tests:
- pytest under services/data now covers hdfc and icici samples; asserts correct amount sign and deterministic row_hash.

Sample outputs (normalized rows):
- HDFC first row: {"date":"01-04-2026","description":"SWIGGY FOOD","amount":-1250.0,"currency":null,"vendor":"HDFC","row_hash":"<sha256>"}
- ICICI second row: {"date":"02/04/2026","description":"COFFEE","amount":-120.5,"currency":null,"vendor":"ICICI","row_hash":"<sha256>"}

Notes for reviewer:
- Mapping heuristics rely on integer column indices in design/vendor-mappings.yaml. If vendor CSVs include headers, use the 'skip_rows' mapping property or pass header_rows to parse_csv.
- Ingest idempotency scans existing staging JSONL files for row_hash collisions before writing new rows; this is sufficient for single-process staging.
- For production, consider a central index (DB) for ingest_rows to guarantee global idempotency across workers.
