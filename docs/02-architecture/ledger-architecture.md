Ledger architecture

Current: single ledger_entry per transaction to record amount and account.
Target: double-entry ledger with separate debit and credit entries per transaction, immutability, and audit trail.

ER sketch (future):
- transactions (id,...)
- ledger_entries (id, transaction_id, account_id, amount, entry_type (debit|credit))

Consistency: transactions should reconcile to zero sum across entries.