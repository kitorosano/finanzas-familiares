#!/usr/bin/env bash
set -euo pipefail

# Vacía movimientos registrados y sus registros dependientes (cuotas, estados de tarjeta,
# aportes a objetivos, ejecuciones de recurrentes, llaves de idempotencia y borradores de WhatsApp),
# preservando usuarios, hogar, cuentas, categorías, cotizaciones, presupuestos, objetivos y recurrentes.
#
# Uso:
#   sudo ./scripts/reset-transactions.sh --dry-run
#   sudo ./scripts/reset-transactions.sh
#   sudo ./scripts/reset-transactions.sh --include-all-audit
#   sudo ./scripts/reset-transactions.sh --no-backup --yes

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CONTAINER="${PG_CONTAINER:-finanzas-postgres}"
ENV_FILE="${FINANZAS_ENV_FILE:-/home/ubuntu/finanzas/.env}"

DRY_RUN=false
INCLUDE_ALL_AUDIT=false
DO_BACKUP=true
ASSUME_YES=false

for arg in "$@"; do
  case "$arg" in
    --dry-run)
      DRY_RUN=true
      ;;
    --include-all-audit)
      INCLUDE_ALL_AUDIT=true
      ;;
    --no-backup)
      DO_BACKUP=false
      ;;
    --yes)
      ASSUME_YES=true
      ;;
    -h|--help)
      sed -n '4,13p' "$0"
      exit 0
      ;;
    *)
      echo "Opción desconocida: $arg" >&2
      echo "Usá --help para ver las opciones disponibles." >&2
      exit 1
      ;;
  esac
done

if [ -f "$ENV_FILE" ]; then
  set -a
  # shellcheck disable=SC1090
  . "$ENV_FILE"
  set +a
fi

DB_NAME="${POSTGRES_DB:-finanzas}"
DB_USER="${POSTGRES_USER:-finanzas_app}"

show_counts() {
  docker exec -i "$CONTAINER" psql -U "$DB_USER" -d "$DB_NAME" -v ON_ERROR_STOP=1 <<'SQL'
SELECT tabla, registros FROM (
  SELECT 'transactions' AS tabla, COUNT(*) AS registros FROM public.transactions
  UNION ALL SELECT 'credit_card_purchases', COUNT(*) FROM public.credit_card_purchases
  UNION ALL SELECT 'credit_card_installments', COUNT(*) FROM public.credit_card_installments
  UNION ALL SELECT 'credit_card_statements', COUNT(*) FROM public.credit_card_statements
  UNION ALL SELECT 'credit_card_statement_payments', COUNT(*) FROM public.credit_card_statement_payments
  UNION ALL SELECT 'savings_goal_contributions', COUNT(*) FROM public.savings_goal_contributions
  UNION ALL SELECT 'recurring_transaction_executions', COUNT(*) FROM public.recurring_transaction_executions
  UNION ALL SELECT 'transaction_idempotency_keys', COUNT(*) FROM public.transaction_idempotency_keys
  UNION ALL SELECT 'transaction_tags', COUNT(*) FROM public.transaction_tags
  UNION ALL SELECT 'whatsapp.transaction_drafts', COUNT(*) FROM whatsapp_integration.transaction_drafts
  UNION ALL SELECT 'audit_log (movimientos/aportes)', COUNT(*) FROM public.audit_log
    WHERE entity_name IN ('transactions', 'savings_goal_contributions')
  UNION ALL SELECT 'audit_log (total)', COUNT(*) FROM public.audit_log
) t
ORDER BY tabla;
SQL
}

echo "Base de datos objetivo: '${DB_NAME}' (contenedor: '${CONTAINER}')"
echo "Conteo actual:"
show_counts

if [ "$DRY_RUN" = true ]; then
  echo "[dry-run] No se modificó ningún dato."
  exit 0
fi

if [ "$ASSUME_YES" = false ]; then
  echo ""
  echo "ATENCIÓN: esto eliminará TODOS los movimientos y sus dependencias en '${DB_NAME}'."
  echo "Se conservarán: usuarios, hogar, cuentas, categorías, cotizaciones, presupuestos, objetivos y recurrentes."
  if [ "$INCLUDE_ALL_AUDIT" = true ]; then
    echo "Además se vaciará TODA la tabla public.audit_log (--include-all-audit)."
  fi
  read -r -p "Escribí VACIAR para confirmar: " CONFIRM
  if [ "$CONFIRM" != "VACIAR" ]; then
    echo "Operación cancelada."
    exit 1
  fi
fi

if [ "$DO_BACKUP" = true ]; then
  echo "Generando backup previo de seguridad..."
  "${SCRIPT_DIR}/backup-db.sh"
fi

AUDIT_SQL="DELETE FROM public.audit_log WHERE entity_name IN ('transactions', 'savings_goal_contributions');"
if [ "$INCLUDE_ALL_AUDIT" = true ]; then
  AUDIT_SQL="TRUNCATE TABLE public.audit_log;"
fi

docker exec -i "$CONTAINER" psql -U "$DB_USER" -d "$DB_NAME" -v ON_ERROR_STOP=1 <<SQL
BEGIN;
TRUNCATE TABLE
  public.transaction_idempotency_keys,
  public.transaction_tags,
  public.savings_goal_contributions,
  public.credit_card_statement_payments,
  public.credit_card_installments,
  public.credit_card_purchases,
  public.credit_card_statements,
  public.recurring_transaction_executions,
  public.transactions,
  whatsapp_integration.transaction_drafts;
${AUDIT_SQL}
COMMIT;
SQL

echo ""
echo "Movimientos vaciados correctamente. Estado posterior:"
show_counts
