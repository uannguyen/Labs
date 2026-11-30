#!/usr/bin/env bash
# Dựng Postgres (Labs/infra) và seed lại database mini_wallet. Chạy lại bao nhiêu lần cũng được.
#   ./mini-wallet/setup-db.sh          (từ thư mục Labs/)
set -euo pipefail
cd "$(dirname "$0")/.."

docker compose -f infra/docker-compose.yml up -d --wait postgres
psql() { docker compose -f infra/docker-compose.yml exec -T postgres psql -U lab -v ON_ERROR_STOP=1 "$@"; }

psql -d lab -tAc "SELECT 1 FROM pg_database WHERE datname = 'mini_wallet'" | grep -q 1 \
  || psql -d lab -c "CREATE DATABASE mini_wallet"
node mini-wallet/seed.mjs | psql -d mini_wallet -q > /dev/null
psql -d mini_wallet -c "SELECT (SELECT count(*) FROM users) users, (SELECT count(*) FROM wallets) wallets, (SELECT count(*) FROM transactions) transactions"
