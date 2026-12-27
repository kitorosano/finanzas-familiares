# Workflows Cron en n8n — Finanzas Familiares

Esta carpeta contiene los workflows programados que mantienen sincronizada la operación diaria contra `finanzas-api` sin intervención manual.

## Workflows incluidos

1. **[exchange-rates-cron.json](./exchange-rates-cron.json)** (`finanzasCronFx01`)
   - **Horario:** todos los días a las `08:00` (`America/Montevideo` / `11:00 UTC`).
   - **Acción:** consulta `https://open.er-api.com/v6/latest/UYU` y registra en `POST /exchange-rates` las cotizaciones del día para `USD → UYU`, `ARS → UYU` y `BRL → UYU` (`source: "open-er-api"`).
   - **Idempotencia:** si la cotización del día ya existe (`409 EXCHANGE_RATE_ALREADY_EXISTS`), la omite sin error.

2. **[recurring-transactions-cron.json](./recurring-transactions-cron.json)** (`finanzasCronRec1`)
   - **Horario:** todos los días a las `09:00` (`America/Montevideo` / `12:00 UTC`).
   - **Acción:** ejecuta `POST /recurring-transactions/execute` para procesar movimientos recurrentes vencidos.
   - **Notificación:** si se ejecutó al menos un movimiento (exitoso o fallido), envía un resumen breve por WhatsApp al primer número de `WHATSAPP_ALLOWED_PHONES`.

## Variables requeridas en n8n

Reutilizan las mismas variables ya configuradas en `n8n-traefik/.env`:

- `FINANZAS_API_BASE_URL`
- `FINANZAS_API_EMAIL`
- `FINANZAS_API_PASSWORD`
- `FINANZAS_HOUSEHOLD_ID` (opcional)
- `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_ALLOWED_PHONES` (solo para avisos del cron de recurrentes)
