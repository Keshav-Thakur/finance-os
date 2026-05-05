#!/usr/bin/env bash
set -euo pipefail

# Hardened migration runner for local development
MIGRATIONS_DIR="$(dirname "$0")"
PSQL=${PSQL:-psql}
DB_URL=${DATABASE_URL:-}

if [ -z "$DB_URL" ]; then
  echo "DATABASE_URL not set; exporting default for local dev"
  DB_URL="postgres://postgres:postgres@localhost:5432/finance_os"
fi

# Detect duplicate numeric prefixes (e.g., 002_ and 002_fix.sql)
prefixes=$(ls "$MIGRATIONS_DIR"/*.sql 2>/dev/null | xargs -n1 basename | sed -E 's/^([0-9]{3})_.+$/\1/' | sort)
dup=$(echo "$prefixes" | uniq -d || true)
if [ -n "$dup" ]; then
  echo "ERROR: Duplicate migration numeric prefixes detected:" >&2
  echo "$dup" >&2
  echo "Please consolidate migrations so prefixes are unique. Aborting." >&2
  exit 1
fi

echo "Running SQL migrations from $MIGRATIONS_DIR against $DB_URL"
# Apply in lexical order and stop on first failure
for f in $(ls "$MIGRATIONS_DIR"/*.sql | sort); do
  echo "Applying $f"
  # Use psql with ON_ERROR_STOP and pass connection string via PGPASSWORD if needed
  PGPASSWORD=${PGPASSWORD:-} "$PSQL" "$DB_URL" -v ON_ERROR_STOP=1 -f "$f"
done

echo "Migrations applied"