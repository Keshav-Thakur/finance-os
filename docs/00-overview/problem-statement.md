Problem statement

Bank statements arrive in many formats (CSV, text PDFs, scanned PDFs). Existing consumer tools are brittle for India-specific formats. Users need a robust pipeline to extract transactions from heterogeneous statements, validate them, and persist authoritative records.

Goals
- Reliable extraction from PDF/CSV
- Deterministic row hashing and idempotent imports
- Audit trail for every persisted transaction

Non-goals
- Not a bank-grade reconciliation service yet (double-entry ledger planned later).