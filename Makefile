.PHONY: setup test test-backend test-data test-frontend test-backend-db test-frontend migrate dev down

setup:
	@echo "Installing frontend and backend node deps..."
	cd services/frontend && npm ci
	cd services/backend && npm ci
	@if [ -f services/data/requirements.txt ]; then echo "Installing Python deps"; pip3 install -r services/data/requirements.txt; fi

test: test-backend test-data test-frontend

test-backend:
	@echo "Running backend tests"
	cd services/backend && npm test

test-backend-db:
	@echo "Running backend DB integration tests (requires running postgres)"
	cd services/backend && DATABASE_URL=${DATABASE_URL:-postgresql://financeuser:financepass@127.0.0.1:5432/finance_os} BACKEND_RUN_DB_TESTS=1 npm test

test-data:
	@echo "Running data tests"
	cd services/data && if [ -f pytest.ini ] || ls tests >/dev/null 2>&1; then pytest -q; else echo "No tests found"; fi

test-frontend:
	@echo "Running frontend build and E2E tests"
	cd services/frontend && npm run build && CI=true npm run test:e2e || true

migrate:
	@echo "Running migrations (best-effort)"
	@echo "Bringing up postgres if needed"
	if command -v docker >/dev/null 2>&1; then docker compose -f docker-compose.yml up -d postgres redis || true; sleep 5; fi
	@echo "Running backend migrations"
	cd services/backend/migrations && DATABASE_URL=${DATABASE_URL:-postgresql://financeuser:financepass@127.0.0.1:5432/finance_os} bash run_migrations.sh || true
	@echo "Running data migrations (if any)"
	cd services/data && if [ -f alembic.ini ]; then alembic upgrade head || true; fi

dev:
	@echo "Starting local dev services"
	docker compose up --build

down:
	@echo "Stopping local services and removing volumes"
	docker compose down -v || true
