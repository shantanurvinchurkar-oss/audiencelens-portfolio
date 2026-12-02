# AudienceLens developer commands. Run `make help` to list them.
.DEFAULT_GOAL := help
BACKEND := cd backend &&
FRONTEND := cd frontend &&

help: ## Show available commands
	@grep -E '^[a-zA-Z_-]+:.*?## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-12s\033[0m %s\n", $$1, $$2}'

setup: ## Install backend and frontend dependencies
	$(BACKEND) uv sync
	$(FRONTEND) npm install

db: ## Start PostgreSQL in Docker
	docker compose up -d --wait db

migrate: ## Apply database migrations
	$(BACKEND) uv run alembic upgrade head

seed: migrate ## Generate and load the synthetic dataset (wipes AudienceLens tables)
	$(BACKEND) uv run python -m app.synthetic.seed

api: ## Run the API at http://localhost:8000 (docs at /docs)
	$(BACKEND) uv run uvicorn app.main:app --reload --port 8000

web: ## Run the frontend at http://localhost:3000
	$(FRONTEND) npm run dev

dev: ## Run API and frontend together
	$(MAKE) -j2 api web

test: ## Run all automated tests
	$(BACKEND) uv run pytest
	$(FRONTEND) npm test

lint: ## Lint and type-check everything
	$(BACKEND) uv run ruff check . && uv run ruff format --check .
	$(FRONTEND) npm run lint && npm run typecheck

.PHONY: help setup db migrate seed api web dev test lint
