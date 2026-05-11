Duplicate detection

- Preview dedupe: ON CONFLICT (job_id,row_hash)
- Persistence dedupe: transactions.source_row_hash unique index
- Consider future: UNIQUE(account_id, source_row_hash) when per-account mapping is stable
- Provide UI indicators for suspected duplicates and allow user to mark duplicates manually
