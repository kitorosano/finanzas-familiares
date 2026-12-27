#!/usr/bin/env bash
set -euo pipefail

# Restauración de un dump creado por backup-db.sh
# Uso: ./scripts/restore-db.sh /home/ubuntu/backups/finanzas/finanzas_YYYYMMDDTHHMMSSZ.dump
if [ $# -lt 1 ]; then
  echo "Uso: $0 <archivo.dump>" >&2
  exit 1
fi

DUMP_FILE="$1"
if [ ! -f "$DUMP_FILE" ]; then
  echo "No existe el archivo: $DUMP_FILE" >&2
  exit 1
fi

CONTAINER="${PG_CONTAINER:-finanzas-postgres}"
ENV_FILE="${FINANZAS_ENV_FILE:-/home/ubuntu/finanzas/.env}"

if [ -f "$ENV_FILE" ]; then
  set -a
  # shellcheck disable=SC1090
  . "$ENV_FILE"
  set +a
fi

DB_NAME="${POSTGRES_DB:-finanzas}"
DB_USER="${POSTGRES_USER:-finanzas_app}"

echo "ATENCIÓN: esto sobrescribirá los objetos en la base '${DB_NAME}' del contenedor '${CONTAINER}'."
read -r -p "Escribí RESTAURAR para confirmar: " CONFIRM
if [ "$CONFIRM" != "RESTAURAR" ]; then
  echo "Operación cancelada."
  exit 1
fi

docker exec -i "$CONTAINER" pg_restore \
  -U "$DB_USER" \
  -d "$DB_NAME" \
  --clean \
  --if-exists \
  --no-owner \
  --no-acl \
  < "$DUMP_FILE"

echo "Restauración completada desde ${DUMP_FILE}."
