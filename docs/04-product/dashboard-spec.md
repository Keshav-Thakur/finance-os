Dashboard spec

- Currency: INR by default
- Sections: recent transactions (DB-backed), net worth summary (demo if not fully computed), action items
- Metadata to include: source confidence, account name, amount, date
- API: GET /api/v1/dashboard returns JSON with summary and recentTransactions
