PDF ingestion architecture

High-level:
- Detect PDF type (text-based vs scanned)
- If text-based: use pypdf / pdfplumber for table extraction
- If scanned: run OCR (Tesseract or cloud OCR) and then table detection
- Apply bank-specific layout heuristics or ML-based table detection
- Produce normalized row objects with confidence scores and raw snippets

Mermaid sequence (simplified):

```mermaid
sequenceDiagram
  User->>Backend: upload PDF
  Backend->>DataService: classify PDF
  DataService-->>Backend: type=text/scanned
  DataService->>OCR: (if scanned) run OCR
  DataService->>Parser: extract tables
  DataService-->>Backend: rows + confidence
```