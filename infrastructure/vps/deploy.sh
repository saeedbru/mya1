#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
COMPOSE_FILE="$SCRIPT_DIR/docker-compose.prod.yml"
ENV_FILE="$SCRIPT_DIR/../../backend-new/.env.prod"

if [ ! -f "$ENV_FILE" ]; then
  echo "ERROR: $ENV_FILE not found. Copy .env.prod.example to backend-new/.env.prod and fill secrets first."
  exit 1
fi

echo "==> Building images"
docker compose -f "$COMPOSE_FILE" build

echo "==> Starting databases"
docker compose -f "$COMPOSE_FILE" up -d postgres redis

echo "==> Running migrations"
docker compose -f "$COMPOSE_FILE" run --rm migrate

if [ "${1:-}" = "--seed" ]; then
  echo "==> Seeding database"
  docker compose -f "$COMPOSE_FILE" run --rm migrate npm run db:seed
fi

echo "==> Starting full stack"
docker compose -f "$COMPOSE_FILE" up -d

echo "==> Reloading nginx"
docker compose -f "$COMPOSE_FILE" exec -T web nginx -s reload || true

echo "==> Done. Current status:"
docker compose -f "$COMPOSE_FILE" ps