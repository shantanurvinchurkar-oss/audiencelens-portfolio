#!/bin/sh
# Container entry point: migrate, seed an empty database once, then serve.
set -e
alembic upgrade head
python -m app.synthetic.bootstrap
exec uvicorn app.main:app --host 0.0.0.0 --port "${PORT:-8000}" --proxy-headers --forwarded-allow-ips='*'
