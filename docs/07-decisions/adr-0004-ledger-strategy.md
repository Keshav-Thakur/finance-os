ADR 0004 — Ledger strategy

Status: proposed
Context: current implementation uses single ledger_entry per transaction.
Decision: move to double-entry ledger in a future sprint; for now persist single entry and record metadata.
Consequences: reconciliation features deferred; clear follow-up planned.