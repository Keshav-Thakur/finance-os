Session: DevOps — Staging setup for finance-os

Summary
- Added CI workflow to validate applying migration `002_enhanced_schema.sql` against ephemeral Postgres.
- Added helper script to start an ephemeral Postgres container for local/CI testing.
- Added runbook documenting backup, apply, verify, and rollback steps for staging.

Files added
- .github/workflows/migration-test.yml
- scripts/ci/start_ephemeral_postgres.sh
- docs/ops/apply-migration-staging.md

Reviewer: Senior Agent

Notes
- The CI workflow uses GitHub Actions services postgres:16-alpine and installs postgresql-client to run psql.
- The migration path used in CI is `services/backend/migrations/002_enhanced_schema.sql`.
