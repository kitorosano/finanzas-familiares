#!/usr/bin/env bash
set -euo pipefail

# Reset general de datos operativos y de prueba de la base de datos:
# - BORRA: transacciones, etiquetas (tags), presupuestos, objetivos de ahorro y aportes,
#   recurrentes y ejecuciones, compras/cuotas/estados/pagos de tarjetas, historial de
#   auditoría, llaves de idempotencia, borradores/mensajes de WhatsApp y categorías personalizadas.
# - RESTAURA: las 14 categorías por defecto (activas, editables por hogar).
# - CONSERVA: usuarios, sesiones, membresías, configuración de hogar, cuentas y tarjetas,
#   monedas y cotizaciones.
#
# Uso:
#   sudo ./scripts/reset-transactions.sh --dry-run
#   sudo ./scripts/reset-transactions.sh
#   sudo ./scripts/reset-transactions.sh --no-backup --yes

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CONTAINER="${PG_CONTAINER:-finanzas-postgres}"
ENV_FILE="${FINANZAS_ENV_FILE:-/home/ubuntu/finanzas/.env}"

DRY_RUN=false
DO_BACKUP=true
ASSUME_YES=false

for arg in "$@"; do
  case "$arg" in
    --dry-run)
      DRY_RUN=true
      ;;
    --no-backup)
      DO_BACKUP=false
      ;;
    --yes)
      ASSUME_YES=true
      ;;
    -h|--help)
      sed -n '4,16p' "$0"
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
SELECT seccion, tabla, registros FROM (
  SELECT 'BORRAR' AS seccion, 'transactions' AS tabla, COUNT(*) AS registros FROM public.transactions
  UNION ALL SELECT 'BORRAR', 'tags', COUNT(*) FROM public.tags
  UNION ALL SELECT 'BORRAR', 'transaction_tags', COUNT(*) FROM public.transaction_tags
  UNION ALL SELECT 'BORRAR', 'budgets', COUNT(*) FROM public.budgets
  UNION ALL SELECT 'BORRAR', 'savings_goals', COUNT(*) FROM public.savings_goals
  UNION ALL SELECT 'BORRAR', 'savings_goal_contributions', COUNT(*) FROM public.savings_goal_contributions
  UNION ALL SELECT 'BORRAR', 'recurring_transactions', COUNT(*) FROM public.recurring_transactions
  UNION ALL SELECT 'BORRAR', 'recurring_transaction_executions', COUNT(*) FROM public.recurring_transaction_executions
  UNION ALL SELECT 'BORRAR', 'credit_card_purchases', COUNT(*) FROM public.credit_card_purchases
  UNION ALL SELECT 'BORRAR', 'credit_card_installments', COUNT(*) FROM public.credit_card_installments
  UNION ALL SELECT 'BORRAR', 'credit_card_statements', COUNT(*) FROM public.credit_card_statements
  UNION ALL SELECT 'BORRAR', 'credit_card_statement_payments', COUNT(*) FROM public.credit_card_statement_payments
  UNION ALL SELECT 'BORRAR', 'transaction_idempotency_keys', COUNT(*) FROM public.transaction_idempotency_keys
  UNION ALL SELECT 'BORRAR', 'audit_log', COUNT(*) FROM public.audit_log
  UNION ALL SELECT 'BORRAR', 'whatsapp.transaction_drafts', COUNT(*) FROM whatsapp_integration.transaction_drafts
  UNION ALL SELECT 'BORRAR', 'whatsapp.processed_messages', COUNT(*) FROM whatsapp_integration.processed_messages
  UNION ALL SELECT 'RESTAURAR', 'categories (actuales -> 14 por defecto)', COUNT(*) FROM public.categories
  UNION ALL SELECT 'CONSERVAR', 'users', COUNT(*) FROM public.users
  UNION ALL SELECT 'CONSERVAR', 'households', COUNT(*) FROM public.households
  UNION ALL SELECT 'CONSERVAR', 'accounts (cuentas y tarjetas)', COUNT(*) FROM public.accounts
  UNION ALL SELECT 'CONSERVAR', 'exchange_rates', COUNT(*) FROM public.exchange_rates
) t
ORDER BY
  CASE seccion WHEN 'BORRAR' THEN 1 WHEN 'RESTAURAR' THEN 2 ELSE 3 END,
  tabla;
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
  echo "ATENCIÓN: esto realizará un RESET GENERAL de datos en '${DB_NAME}':"
  echo "  - Borrará transacciones, etiquetas, presupuestos, ahorros, recurrentes, estados/cuotas de tarjetas, auditoría y borradores de WhatsApp."
  echo "  - Restaurará únicamente las 14 categorías por defecto."
  echo "  - Conservará usuarios, sesiones, configuración de hogar, cuentas/tarjetas y cotizaciones."
  read -r -p "Escribí RESET para confirmar: " CONFIRM
  if [ "$CONFIRM" != "RESET" ]; then
    echo "Operación cancelada."
    exit 1
  fi
fi

if [ "$DO_BACKUP" = true ]; then
  echo "Generando backup previo de seguridad..."
  "${SCRIPT_DIR}/backup-db.sh"
fi

docker exec -i "$CONTAINER" psql -U "$DB_USER" -d "$DB_NAME" -v ON_ERROR_STOP=1 <<'SQL'
BEGIN;

TRUNCATE TABLE
  public.transaction_idempotency_keys,
  public.transaction_tags,
  public.tags,
  public.savings_goal_contributions,
  public.savings_goals,
  public.budgets,
  public.credit_card_statement_payments,
  public.credit_card_installments,
  public.credit_card_purchases,
  public.credit_card_statements,
  public.recurring_transaction_executions,
  public.recurring_transactions,
  public.transactions,
  public.audit_log,
  whatsapp_integration.transaction_drafts,
  whatsapp_integration.processed_messages;

DELETE FROM public.categories;

INSERT INTO public.categories (
  household_id,
  name,
  category_type,
  is_system,
  is_active,
  sort_order
)
SELECT
  h.id,
  d.name,
  d.category_type,
  FALSE,
  TRUE,
  d.sort_order
FROM public.households h
CROSS JOIN (
  VALUES
    ('Alimentación',          'expense', 10),
    ('Vivienda',              'expense', 20),
    ('Transporte',            'expense', 30),
    ('Salud',                 'expense', 40),
    ('Educación',             'expense', 50),
    ('Servicios',             'expense', 60),
    ('Entretenimiento',       'expense', 70),
    ('Compras personales',    'expense', 80),
    ('Restaurantes',          'expense', 90),
    ('Viajes',                'expense', 100),
    ('Otros gastos',          'expense', 110),
    ('Salario',               'income',  10),
    ('Trabajo independiente', 'income',  20),
    ('Otros ingresos',        'income',  30)
) AS d(name, category_type, sort_order);

COMMIT;
SQL

echo ""
echo "Reset general completado correctamente. Estado posterior:"
show_counts
