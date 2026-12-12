#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
COMPOSE_FILE="$SCRIPT_DIR/docker-compose.prod.yml"
ENV_FILE="$SCRIPT_DIR/../../backend-new/.env.prod"

if [ ! -f "$ENV_FILE" ]; then
  echo "ERROR: $ENV_FILE not found. Copy .env.prod.example to backend-new/.env.prod and fill secrets first."
  exit 1
fi

echo "==> Pulling missing base images (with retries for transient registry failures)"
for image in node:20-alpine nginx:1.27-alpine postgres:15-alpine redis:7-alpine; do
  if docker image inspect "$image" >/dev/null 2>&1; then
    continue
  fi
  pulled=""
  for attempt in 1 2 3 4 5; do
    if docker pull "$image"; then
      pulled="yes"
      break
    fi
    echo "Pull of $image failed (attempt $attempt/5)."
    if [ "$attempt" -lt 5 ]; then
      sleep 10
    fi
  done
  if [ -z "$pulled" ]; then
    echo "ERROR: could not pull $image after 5 attempts. Check the registry mirror in /etc/docker/daemon.json and rerun."
    exit 1
  fi
done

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