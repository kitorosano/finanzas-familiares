#!/usr/bin/env bash
set -euo pipefail

# Backup diario comprimido de finanzas-postgres (PostgreSQL 17)
CONTAINER="${PG_CONTAINER:-finanzas-postgres}"
ENV_FILE="${FINANZAS_ENV_FILE:-/home/ubuntu/finanzas/.env}"
BACKUP_DIR="${BACKUP_DIR:-/home/ubuntu/backups/finanzas}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"

if [ -f "$ENV_FILE" ]; then
  set -a
  # shellcheck disable=SC1090
  . "$ENV_FILE"
  set +a
fi

DB_NAME="${POSTGRES_DB:-finanzas}"
DB_USER="${POSTGRES_USER:-finanzas_app}"

mkdir -p "$BACKUP_DIR"

TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
OUT_FILE="${BACKUP_DIR}/${DB_NAME}_${TIMESTAMP}.dump"
TMP_FILE="${OUT_FILE}.tmp"

docker exec "$CONTAINER" pg_dump -U "$DB_USER" -d "$DB_NAME" -Fc --no-owner --no-acl > "$TMP_FILE"

# Verificar que el dump es legible por pg_restore antes de publicarlo
docker exec -i "$CONTAINER" pg_restore --list < "$TMP_FILE" >/dev/null
mv "$TMP_FILE" "$OUT_FILE"

if id ubuntu >/dev/null 2>&1; then
  chown -R ubuntu:ubuntu "$BACKUP_DIR"
fi

# Retención: eliminar dumps más antiguos que RETENTION_DAYS
find "$BACKUP_DIR" -maxdepth 1 -type f -name "${DB_NAME}_*.dump" -mtime +"$RETENTION_DAYS" -delete

SIZE="$(du -h "$OUT_FILE" | cut -f1)"
echo "[$(date -u +%FT%TZ)] Backup OK: ${OUT_FILE} (${SIZE})"
