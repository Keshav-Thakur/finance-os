#!/usr/bin/env bash
set -euo pipefail

POSTGRES_USER="${POSTGRES_USER:-financeuser}"
POSTGRES_PASSWORD="${POSTGRES_PASSWORD:-financepass}"
POSTGRES_DB="${POSTGRES_DB:-finance_os}"
CONTAINER_NAME="${CONTAINER_NAME:-finance-os-ephemeral-postgres}"
IMAGE="${IMAGE:-postgres:16-alpine}"

# Remove any existing container with the same name
if docker ps -a --format '{{.Names}}' | grep -q "^${CONTAINER_NAME}$"; then
  docker rm -f "${CONTAINER_NAME}" >/dev/null 2>&1 || true
fi

# Run ephemeral Postgres
docker run --name "$CONTAINER_NAME" \
  -e POSTGRES_USER="$POSTGRES_USER" \
  -e POSTGRES_PASSWORD="$POSTGRES_PASSWORD" \
  -e POSTGRES_DB="$POSTGRES_DB" \
  -p 5432:5432 -d "$IMAGE"

# Wait until healthy
echo "Waiting for Postgres to be ready..."
until docker exec "$CONTAINER_NAME" pg_isready -U "$POSTGRES_USER" >/dev/null 2>&1; do
  sleep 1
done

echo "Postgres is ready at localhost:5432"

echo "To stop and remove: docker rm -f $CONTAINER_NAME"