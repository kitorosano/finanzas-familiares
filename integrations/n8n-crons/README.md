# Workflows Cron en n8n — Finanzas Familiares

Esta carpeta contiene los workflows programados que mantienen sincronizada la operación diaria contra `finanzas-api` sin intervención manual.

## Workflows incluidos

1. **[exchange-rates-cron.json](./exchange-rates-cron.json)** (`finanzasCronFx01` · `Finanzas · Cron Cotizaciones (08:00)`)
   - **Horario:** todos los días a las `08:00` (`America/Montevideo` / `11:00 UTC`).
   - **Acción:** consulta `https://open.er-api.com/v6/latest/UYU` y registra en `POST /exchange-rates` las cotizaciones del día para `USD → UYU`, `ARS → UYU` y `BRL → UYU` (`source: "open-er-api"`).
   - **Idempotencia:** si la cotización del día ya existe (`409 EXCHANGE_RATE_ALREADY_EXISTS`), la omite sin error.

2. **[recurring-transactions-cron.json](./recurring-transactions-cron.json)** (`finanzasCronRec1` · `Finanzas · Cron Recurrentes (09:00)`)
   - **Horario:** todos los días a las `09:00` (`America/Montevideo` / `12:00 UTC`).
   - **Acción:** ejecuta `POST /recurring-transactions/execute` para procesar movimientos recurrentes vencidos.
   - **Notificación:** si se ejecutó al menos un movimiento (exitoso o fallido), envía un resumen breve por WhatsApp al primer número de `WHATSAPP_ALLOWED_PHONES`.

3. **[alerts-cron.json](./alerts-cron.json)** (`finanzasCronAlrt1` · `Finanzas · Cron Alertas (10:00)`)
   - **Horario:** todos los días a las `10:00` (`America/Montevideo` / `13:00 UTC`).
   - **Acción:** consulta `GET /dashboard/alerts`, verifica que `settings.whatsappAlertsEnabled` esté habilitado y envía un resumen consolidado en español por WhatsApp Cloud API (`v21.0`) a **todos** los números configurados en `WHATSAPP_ALLOWED_PHONES`.
   - **Deduplicación:** persiste en `$getWorkflowStaticData('global').sentAlerts` un mapa `clave → YYYY-MM-DD` (con depuración automática a los 45 días):
     - **Vencimientos de tarjetas:** `card:<statementId>:<dueDate>:<severity>:<due|soon>` — notifica una vez al entrar en la ventana previa al vencimiento y nuevamente si llega al día de vencimiento o queda vencida.
     - **Presupuestos:** `budget:<budgetId>:<periodEnd>:<severity>` — notifica una vez al cruzar el umbral de advertencia (⚠️) y otra vez si alcanza el umbral crítico (🚨).
   - **Configuración de umbrales:** los días de anticipación para tarjetas (`cardDueAlertDays`), los porcentajes de advertencia/crítico de presupuestos (`budgetAlertWarningPct`, `budgetAlertCriticalPct`) y la activación general de alertas por WhatsApp (`whatsappAlertsEnabled`) se ajustan desde la aplicación web en **Más → Hogar** (`PATCH /household`).

## Variables requeridas en n8n

Reutilizan las mismas variables ya configuradas en `n8n-traefik/.env`:

- `FINANZAS_API_BASE_URL`
- `FINANZAS_API_EMAIL`
- `FINANZAS_API_PASSWORD`
- `FINANZAS_HOUSEHOLD_ID` (opcional)
- `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_ALLOWED_PHONES` (avisos del cron de recurrentes y alertas de tarjetas/presupuestos)
