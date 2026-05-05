Summary of changes

- Updated services/data/parser.py:
  - Added header-name based column lookup (supports HDFC header names)
  - Implemented robust header detection and support for skip_rows
  - Normalizes common Indian date formats (DD-MM-YYYY, DD/MM/YYYY, YYYY-MM-DD) to ISO (YYYY-MM-DD)
  - Preserves existing debit/credit and tx_type handling; enhanced heuristics for signed amounts
  - Bumped deterministic row hash parser_version to v3 for stability

- Updated design/vendor-mappings.yaml:
  - Added/updated mappings for hdfc_bank_statement, icici_bank_statement, sbi_bank_statement, axis_bank_statement
  - HDFC mapping uses header names for header-aware parsing; SBI mapping includes skip_rows: 1

- Added fixtures:
  - services/data/samples/sbi.csv

- Added tests:
  - services/data/tests/test_parser_additional.py (header-skip, invalid-row, idempotency checks)

Test results: services/data tests all pass (6 passed).

Artifacts:
- Patch: patches/parser-upgrade.patch
- Test output: test-outputs/data-parser-tests.md

Notes:
- Did not commit changes to git; patches and artifacts are saved under the repository.
- YAML loader uses yaml.safe_load when available; a fallback parser is retained for resilience.
