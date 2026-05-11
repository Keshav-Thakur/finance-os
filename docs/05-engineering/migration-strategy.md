Migration strategy

- Migrations must be idempotent and safe to run multiple times
- Verify role provisioning (financeuser) during migration checks
- Keep backups and rollback plan for production
- Use small migration batches and smoke tests after applying migrations