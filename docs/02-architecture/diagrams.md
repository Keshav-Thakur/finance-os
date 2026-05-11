# Diagrams — system and flows (Mermaid)

This file centralizes the primary Mermaid diagrams referenced across architecture and requirements. Diagrams are intentionally schematic and avoid using any real or synthetic financial data.

1) System context

```mermaid
flowchart LR
  User[User Browser] --> Frontend[Frontend (Next.js)]
  Frontend --> Backend[Backend API (Node/Express)]
  Backend --> Parser[Parser Service (Python)]
  Backend --> DB[(Postgres)]
  Parser --> OCR[OCR Worker]
```

2) CSV ingestion (sequence)

```mermaid
sequenceDiagram
  participant U as User
  participant F as Frontend
  participant B as Backend
  participant P as Parser
  U->>F: upload CSV file
  F->>B: POST /api/v1/imports (file)
  B->>P: /parse -> parsed rows
  P-->>B: rows [{row_index,row_hash,...}]
  B->>DB: insert ingest_rows (ON CONFLICT job_id,row_hash DO NOTHING)
  B-->>F: preview payload
```

3) PDF ingestion (text-first, OCR fallback)

```mermaid
sequenceDiagram
  participant U as User
  participant F as Frontend
  participant B as Backend
  participant P as Parser
  participant O as OCR

  U->>F: upload PDF (optional password)
  F->>B: POST /api/v1/imports
  B->>P: /parse -> detect text vs scanned
  alt text-based
    P-->>B: parsed rows
  else scanned
    P->>O: OCR request
    O-->>P: OCR text
    P-->>B: parsed rows with low confidence
  end
  B->>DB: create ingest_job + ingest_rows
  B-->>F: preview
```

4) Preview → Confirm → Persist (sequence)

```mermaid
sequenceDiagram
  U->>F: review rows
  F->>B: POST /api/v1/imports/:id/confirm
  B->>DB: for each ingest_row -> if transactions.source_row_hash exists link else insert transaction + ledger_entries
  DB-->>B: persist confirmation
  B-->>F: import result
```

5) Idempotency model (flow)

```mermaid
flowchart TD
  IngestJob[Ingest Job] -->|rows with row_hash| PreviewDedup
  PreviewDedup -->|UNIQUE(job_id,row_hash)| Persist
  Persist -->|source_row_hash| TransactionUniq
  TransactionUniq --> Done[Transaction persisted once]
```

6) ERD (reference)

```mermaid
erDiagram
  USERS ||--o{ ACCOUNTS : owns
  USERS ||--o{ TRANSACTIONS : creates
  ACCOUNTS ||--o{ LEDGER_ENTRIES : contains
  TRANSACTIONS ||--o{ LEDGER_ENTRIES : posts
  INGEST_JOBS ||--o{ INGEST_ROWS : contains
  INGEST_ROWS }o--|| TRANSACTIONS : links
```

Notes
- Diagrams avoid data examples and focus on flow and contracts.
- Include these diagrams in PRs or docs when discussing architecture changes.

