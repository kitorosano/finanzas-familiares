#!/usr/bin/env bash
set -euo pipefail

# Aplica migraciones SQL pendientes en orden numérico consultando schema_migrations
CONTAINER="${PG_CONTAINER:-finanzas-postgres}"
ENV_FILE="${FINANZAS_ENV_FILE:-/home/ubuntu/finanzas/.env}"
MIGRATIONS_DIR="${MIGRATIONS_DIR:-/home/ubuntu/finanzas/migrations}"

if [ -f "$ENV_FILE" ]; then
  set -a
  # shellcheck disable=SC1090
  . "$ENV_FILE"
  set +a
fi

DB_NAME="${POSTGRES_DB:-finanzas}"
DB_USER="${POSTGRES_USER:-finanzas_app}"

APPLIED="$(docker exec "$CONTAINER" psql -U "$DB_USER" -d "$DB_NAME" -tAc "SELECT version FROM schema_migrations" 2>/dev/null || true)"

COUNT=0
for f in $(ls -1 "$MIGRATIONS_DIR"/*.sql | sort); do
  BASE="$(basename "$f")"
  VER="${BASE%%_*}"
  if echo "$APPLIED" | grep -qx "$VER"; then
    continue
  fi
  echo "Aplicando migración ${BASE}..."
  docker exec -i "$CONTAINER" psql -U "$DB_USER" -d "$DB_NAME" -v ON_ERROR_STOP=1 < "$f"
  COUNT=$((COUNT + 1))
done

if [ "$COUNT" -eq 0 ]; then
  echo "Todas las migraciones ya están aplicadas."
else
  echo "Se aplicaron ${COUNT} migración(es) pendiente(s)."
fi
