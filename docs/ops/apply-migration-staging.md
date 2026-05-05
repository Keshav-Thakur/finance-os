# Applying Migration to Staging (Runbook)

This runbook describes steps to safely apply a schema migration to the staging database, how to back up before change, verification steps, and rollback instructions.

Prerequisites
- Access to the staging Postgres server (SSH or VPN) and credentials
- psql and pg_dump installed locally or on the jump host
- A migration SQL file (example: services/backend/migrations/002_enhanced_schema.sql)
- Enough disk space to store backups

Steps
1. Create a consistent backup
   - ON STAGING: run
     pg_dump -h <staging-host> -p <port> -U <user> -Fc -f staging-backup-`date +%Y%m%dT%H%M%S`.dump <database>
   - Verify the backup file exists and is non-zero, and consider copying it to an off-host safe location.

2. Review migration
   - Inspect the SQL file for destructive operations (DROP TABLE/ALTER COLUMN that is not backward compatible).
   - Confirm application compatibility and maintenance window.

3. Run migration (safe approach)
   - Test locally against an ephemeral Postgres instance (see scripts/ci/start_ephemeral_postgres.sh)
   - On staging, run:
     PGPASSWORD=<password> psql -h <staging-host> -p <port> -U <user> -d <database> -f services/backend/migrations/002_enhanced_schema.sql
   - If your migration modifies data or is long-running, perform it in a maintenance window.

4. Verify migration
   - Check application logs and run smoke tests.
   - Inspect schema changes: e.g., run `\d table_name` or query schema_migrations table if present.

5. Rollback (if needed)
   - If the migration failed or introduced regressions, restore from backup:
     pg_restore -h <staging-host> -p <port> -U <user> -d <database> --clean --if-exists staging-backup-YYYYMMDDTHHMMSS.dump
   - Alternatively, if the migration has a down-script, apply it (ensure it was tested).

Notes and best practices
- Always test migrations on a copy of production/staging data before applying in staging.
- Prefer additive, backward-compatible schema changes when possible (add columns, create new tables) and perform in separate deployments.
- Keep migration files in version control and reference them in CI that validates they apply cleanly.
- For complex migrations consider creating a toggle or migration runner that performs batched data migrations with checkpoints.
