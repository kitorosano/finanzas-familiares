# Contrato de Integración — WhatsApp Cloud API + n8n + API Fastify

Este documento define el contrato técnico y funcional para registrar movimientos financieros (`expense`, `income`, `transfer`) desde WhatsApp utilizando **WhatsApp Cloud API (Meta)**, **n8n** como orquestador y la **API Fastify** como única autoridad de validación, estado de borradores y persistencia financiera.

---

## 1. Principios de diseño

1. **Flujo confiable antes que agente complejo:** En v1 no se utiliza un agente autónomo con herramientas abiertas. El flujo sigue una máquina de estados determinista: **recepción → extracción acotada → validación contra API → pregunta por campo faltante → confirmación explícita → registro transaccional**.
2. **Separación clara de responsabilidades:**
   - **n8n** recibe webhooks de Meta, normaliza el mensaje, deduplica `wamid`, conserva el borrador conversacional en un esquema dedicado de PostgreSQL (`whatsapp_integration`), consulta catálogos de la API, ejecuta la extracción estructurada y envía respuestas por WhatsApp Cloud API.
   - **API Fastify + PostgreSQL (`public`)** se mantiene enfocada en el dominio financiero: entrega cuentas y categorías válidas y registra la transacción final de forma atómica e idempotente (`POST /transactions` con `Idempotency-Key`).
3. **Consistencia financiera garantizada:** Ningún mensaje crea una transacción sin pasar por resumen previo y confirmación explícita del usuario. n8n **nunca** escribe en las tablas financieras de `public`.

---

## 2. Arquitectura y red local

Todos los servicios operan en la misma red Docker (`n8n-traefik_default`):

```text
WhatsApp Cloud API (Meta)
        │  HTTPS Webhook (Traefik)
        ▼
      n8n (orquestador)
        │  HTTP interno: http://finanzas-api:3000
        ▼
  finanzas-api (Fastify)
        │  TCP interno: finanzas-postgres:5432
        ▼
  finanzas-postgres (PostgreSQL 17)
```

---

## 3. Datos que recibe n8n (WhatsApp Cloud API)

### 3.1 Verificación del webhook (`GET`)
Meta valida el webhook enviando `hub.mode=subscribe`, `hub.verify_token` y `hub.challenge`. n8n responde `200 text/plain` con `hub.challenge` si `hub.verify_token` coincide con el secreto configurado.

### 3.2 Eventos entrantes (`POST`)
Meta envía `entry[0].changes[0].value`. El flujo de n8n debe:

1. **Responder `200 OK` rápido** para evitar reintentos innecesarios de Meta.
2. **Ignorar eventos que no sean mensajes entrantes de usuario** (por ejemplo, `statuses` de entrega/lectura).
3. **Filtrar por lista blanca de teléfonos autorizados** (miembros del hogar configurados en n8n o mapeados a su usuario). Mensajes de números no autorizados se descartan silenciosamente.
4. **Normalizar el mensaje entrante** a un objeto interno único:

```json
{
  "channel": "whatsapp",
  "externalMessageId": "wamid.HBgMNTk4...",
  "senderPhone": "59899123456",
  "receivedAt": "2026-12-09T20:15:00Z",
  "inputType": "text | interactive_button | interactive_list",
  "text": "Gasté 350 pesos en combustible con Itaú",
  "interactiveId": null
}
```

- Si `message.type === "text"`: `text = message.text.body`.
- Si `message.type === "interactive"`:
  - `button_reply`: `interactiveId = message.interactive.button_reply.id`, `text = button_reply.title`.
  - `list_reply`: `interactiveId = message.interactive.list_reply.id`, `text = list_reply.title`.
- Si llega un tipo no soportado en v1 (`audio`, `image`, `document`, `sticker`): responder educadamente que por ahora solo se aceptan mensajes de texto.

### 3.3 Deduplicación de webhooks (`wamid`)
Meta puede entregar el mismo webhook más de una vez. Antes de procesar, n8n inserta `externalMessageId` (`wamid`) en `whatsapp_integration.processed_messages` con `ON CONFLICT DO NOTHING RETURNING external_message_id`. Si no devuelve fila, el mensaje ya fue procesado y n8n corta la ejecución sin duplicar preguntas ni transacciones.

---

## 4. Autenticación de n8n contra la API

La API v1 utiliza JWT de acceso (`Authorization: Bearer <token>`) y cookie `HttpOnly` rotativa `finanzas_refresh`:

- `POST /auth/login` tiene rate limit de **5 requests / 15 minutos**.
- `POST /auth/refresh` tiene rate limit de **10 requests / 1 minuto**.

**Regla operativa para n8n:**
- Usar un usuario dedicado del hogar (o uno por miembro si se desea auditar quién registró cada movimiento).
- **No hacer `POST /auth/login` en cada mensaje de WhatsApp.**
- Mantener el par `(accessToken, expiresAt, refreshCookie)` en estado reutilizable de n8n (sub-workflow de autenticación):
  1. Si `accessToken` vigente (con margen de 60s), reutilizarlo.
  2. Si expiró y existe `refreshCookie`, llamar `POST /auth/refresh` enviando `Cookie: finanzas_refresh=...` y actualizar ambos valores.
  3. Solo si no hay sesión o el refresh falla con `401`, ejecutar `POST /auth/login`.

---

## 5. Consulta de opciones disponibles en la API

Para evitar valores inventados o inconsistentes, n8n siempre contrasta lo extraído contra los catálogos activos del hogar:

1. **Cuentas activas:**
   - `GET /accounts?includeInactive=false`
   - Campos relevantes para matching y preguntas: `id`, `name`, `accountType`, `currencyCode`, `institution`.
2. **Categorías activas (para `expense` e `income`):**
   - `GET /categories?categoryType=<expense|income>&includeInactive=false`
   - Campos relevantes: `id`, `name`, `categoryType`, `parentId`.

**Reglas de resolución de opciones:**
- **Coincidencia única** (exacta o normalizada sin tildes/mayúsculas, o selección por `interactiveId` de lista/botón): se resuelve automáticamente al UUID.
- **Múltiples coincidencias** (ej. "Itaú" coincide con "Itaú Débito UYU" e "Itaú Visa UYU"): no adivinar; presentar las opciones coincidentes en una lista interactiva de WhatsApp (`interactive_list`) para que el usuario elija una.
- **Sin coincidencia:** informar que no se encontró la cuenta/categoría y mostrar las opciones activas disponibles.

---

## 6. Conservación del borrador en n8n (PostgreSQL `whatsapp_integration`)

El borrador conversacional es estado temporal de UX exclusivo del canal WhatsApp (la aplicación web utiliza estado de formulario / `localStorage` y envía directamente a `POST /transactions`). Por eso se guarda en un esquema aislado `whatsapp_integration` en PostgreSQL, gestionado por el nodo Postgres de n8n (ver script en [integrations/whatsapp-n8n/schema.sql](../integrations/whatsapp-n8n/schema.sql)).

### 6.1 Tablas gestionadas por n8n

**`whatsapp_integration.processed_messages`:**
- `external_message_id` (TEXT, PK — `wamid` de Meta)
- `sender_phone` (TEXT)
- `processed_at` (TIMESTAMPTZ)

**`whatsapp_integration.transaction_drafts`:**
- `id` (UUID, PK)
- `sender_phone` (TEXT — clave de conversación)
- `status` (`'collecting' | 'awaiting_confirmation' | 'confirmed' | 'cancelled' | 'expired'`)
- `transaction_type` (`'expense' | 'income' | 'transfer' | NULL`)
- `account_id` (UUID, NULL), `account_name` (TEXT, NULL), `account_currency_code` (TEXT, NULL), `account_type` (TEXT, NULL)
- `transfer_account_id` (UUID, NULL), `transfer_account_name` (TEXT, NULL), `transfer_account_currency_code` (TEXT, NULL)
- `category_id` (UUID, NULL), `category_name` (TEXT, NULL)
- `amount` (NUMERIC, NULL), `transfer_amount` (NUMERIC, NULL)
- `currency_hint` (TEXT, NULL)
- `occurred_at` (TIMESTAMPTZ, NULL)
- `description` (TEXT, NULL), `notes` (TEXT, NULL)
- `installments_count` (INTEGER, NULL)
- `exchange_rate_to_base` (NUMERIC, NULL), `transfer_exchange_rate_to_base` (NUMERIC, NULL)
- `pending_field` (TEXT, NULL — último campo preguntado para interpretar respuestas cortas)
- `confirmed_transaction_id` (UUID, NULL — ID devuelto por `POST /transactions` o actualizado vía `PATCH /transactions/:id`)
- `draft_mode` (`'create' | 'edit'`, NOT NULL DEFAULT `'create'`)
- `target_transaction_id` (UUID, NULL — movimiento objetivo cuando `draft_mode = 'edit'`)
- `original_snapshot` (JSONB, NULL — lista de candidatos o snapshot original del movimiento para diff `Antes → Después`)
- `expires_at` (TIMESTAMPTZ — TTL de 30 minutos desde la última interacción)
- `created_at`, `updated_at`

**Restricción de unicidad:** índice único parcial que garantiza a lo sumo **un borrador abierto** (`status IN ('collecting', 'awaiting_confirmation')`) por `sender_phone`.

### 6.2 Operaciones sobre el borrador en n8n

- **Expiración automática:** al iniciar cada mensaje, n8n marca como `expired` cualquier borrador abierto con `expires_at <= NOW()` para ese `sender_phone`.
- **Lectura del borrador activo:** `SELECT ... FROM whatsapp_integration.transaction_drafts WHERE sender_phone = $1 AND status IN ('collecting', 'awaiting_confirmation')`.
- **Creación / actualización:** `INSERT` o `UPDATE` fusionando los campos nuevos sobre los existentes (sin descartar datos ya validados), recalculando `pending_field` y renovando `expires_at = NOW() + INTERVAL '30 minutes'`.
- **Cancelación:** `UPDATE ... SET status = 'cancelled'`.
- **Confirmación:** tras respuesta `201`/`200` de `POST /transactions`, `UPDATE ... SET status = 'confirmed', confirmed_transaction_id = $2`.

---

## 7. Campos obligatorios y orden de preguntas pendientes

La API determina `missingFields` en un orden determinista según `transactionType`:

### Caso A: Gasto (`expense`) o Ingreso (`income`)
1. `transactionType` (si aún no está definido)
2. `amount` (> 0)
3. `accountId` (cuenta activa del hogar; si se detectó moneda en el texto, debe coincidir con `account.currencyCode` o advertirse)
4. `categoryId` (categoría activa del mismo `categoryType`)
5. `installmentsCount` *(solo si `transactionType === 'expense'` y la cuenta es `credit_card`; default configurable a `1` si el usuario confirma sin cuotas o se pregunta explícitamente "¿En cuántas cuotas? (1 para contado)")*
6. `exchangeRateToBase` *(solo si `account.currencyCode !== household.baseCurrencyCode` y no existe cotización histórica aplicable en `/exchange-rates`)*

### Caso B: Transferencia (`transfer`)
1. `accountId` (cuenta de origen activa)
2. `transferAccountId` (cuenta de destino activa y distinta de origen)
3. `amount` (importe debitado en origen, > 0)
4. `transferAmount` (si ambas cuentas tienen la misma moneda, la API lo iguala automáticamente a `amount`; si tienen distinta moneda, se pregunta el importe acreditado en destino)
5. `exchangeRateToBase` / `transferExchangeRateToBase` *(solo si alguna cuenta difiere de la moneda base y falta cotización histórica)*

> **Descripción y fecha:** `occurredAt` toma la fecha/hora actual si el usuario no indicó otra ("ayer", fecha explícita). `description` se completa con lo extraído o el nombre de la categoría si el usuario no agregó detalle.

---

## 8. Flujo paso a paso en n8n (sin agente complejo)

```text
1. Webhook WhatsApp Cloud API (POST)
        │
2. Filtrar eventos de estado + validar teléfono autorizado + normalizar mensaje
        │
3. Deduplicar wamid en Postgres (whatsapp_integration.processed_messages)
        │
4. Expirar borradores vencidos + leer borrador activo en Postgres
        │
5. Obtener sesión válida contra API (Bearer JWT + refresh cacheado)
        │
6. Detectar comandos globales (prioridad alta):
   - "cancelar" / botón CANCEL_DRAFT  ──► marcar draft 'cancelled' en Postgres
   - "confirmar" / "sí" / botón CONFIRM_DRAFT (solo si status === 'awaiting_confirmation')
                                      ──► si draft_mode === 'edit': PATCH /transactions/:targetId (solo campos modificados)
                                      ──► si draft_mode === 'create': POST /transactions con Idempotency-Key: whatsapp-draft:<draftId>
                                      ──► marcar draft 'confirmed' en Postgres
   - "editar" / "corregir" (si no hay borrador 'create' activo)
                                      ──► GET /transactions?limit=15, filtrar anulados y pagos de tarjeta, mostrar últimos 5
                                      ──► iniciar/actualizar draft con draft_mode = 'edit' y pending_field = 'edit_select_tx'
   - "registrar" / "nuevo gasto" / "nuevo ingreso" / "transferencia"
                                      ──► iniciar/reiniciar borrador en modo guiado ('create')
        │
7. Si NO es comando de cierre:
   - Consultar catálogos activos (GET /accounts?includeInactive=false, GET /categories?includeInactive=false)
   - Ejecutar extractor determinista (reglas + parser estructurado acotado):
     • Si había borrador con `pending_field`, priorizar interpretar el mensaje como respuesta a ese campo (o corrección explícita).
     • Si es mensaje nuevo, extraer campos: transactionType, amount, currencyHint, accountHint, transferAccountHint, categoryHint, description, occurredAt, installmentsCount.
   - Resolver hints contra catálogos reales:
     • Si hay ambigüedad (2+ cuentas o categorías), responder con lista interactiva de WhatsApp sin sobreescribir el campo.
   - Calcular missingFields / nextQuestionField y guardar borrador en Postgres
        │
8. Responder por WhatsApp Cloud API:
   - `status === 'collecting'`            ──► preguntar únicamente `nextQuestionField` (botones/listas cuando haya <= 10 opciones)
   - `status === 'awaiting_confirmation'` ──► enviar resumen completo + botones [Confirmar] [Corregir] [Cancelar]
                                              (en creación: `CORRECT_DRAFT` abre lista `CORR_FIELD:*`; en edición: `EDIT_ANOTHER_FIELD` vuelve a `EDIT_FIELD:*`)
```

---

## 9. Confirmación, idempotencia y manejo de errores

### 9.1 Formato del resumen antes de confirmar
Ejemplo para gasto:
> Voy a registrar este movimiento:
> - **Tipo:** Gasto
> - **Importe:** \$350 UYU
> - **Cuenta:** Itaú Débito
> - **Categoría:** Combustible
> - **Detalle:** Combustible
> - **Fecha:** 09/12/2026
>
> ¿Confirmás el registro? *(Botones: **Confirmar** / **Cancelar**, o respondé qué campo querés corregir)*

### 9.2 Ejecución atómica e idempotente
Cuando el usuario confirma:
1. n8n construye el payload exacto de `POST /transactions` desde el borrador activo y envía el header:
   ```text
   Idempotency-Key: whatsapp-draft:<draft.id>
   ```
2. La API Fastify ejecuta la operación dentro de `withTransaction`:
   - Si la `Idempotency-Key` no existe para el hogar, ejecuta `createTransactionWithClient` (locks de cuentas, validaciones, cuotas, conversión de moneda y auditoría), guarda la clave + hash del payload + `transaction_id` y devuelve `201`.
   - Si la `Idempotency-Key` ya existía con el mismo payload (por ej. reintento tras timeout), devuelve `200` con la transacción originalmente creada sin duplicar.
   - Si la `Idempotency-Key` fue reutilizada con otro payload, devuelve `409` (`IDEMPOTENCY_KEY_CONFLICT`).
3. Al recibir `201` o `200`, n8n marca el borrador como `confirmed` en PostgreSQL guardando `confirmed_transaction_id` y envía el mensaje de confirmación al usuario.

### 9.3 Manejo de errores conocidos
| Código API | Respuesta sugerida en WhatsApp |
| --- | --- |
| `ACCOUNT_INACTIVE` / `ACCOUNT_NOT_FOUND` | "La cuenta seleccionada ya no está activa. Elegí otra cuenta:" + lista interactiva |
| `CATEGORY_TYPE_MISMATCH` / `CATEGORY_NOT_FOUND` | "Esa categoría no corresponde al tipo de movimiento. Elegí una categoría válida:" + lista |
| `EXCHANGE_RATE_NOT_FOUND` / `EXCHANGE_RATE_REQUIRED` | "No encontré cotización cargada para esa moneda. ¿Qué tipo de cambio querés usar?" |
| `USE_CREDIT_CARD_PAYMENT` | "Para pagar una tarjeta de crédito hay que usar el flujo de pago de tarjeta (aún no disponible por WhatsApp)." |
| `DRAFT_EXPIRED` | "El borrador anterior venció por inactividad. Mandame el movimiento de nuevo cuando quieras." |
| `401` / `SESSION_EXPIRED` | n8n refresca sesión automáticamente y reintenta 1 vez antes de informar error técnico. |
| `500` / timeout | "Hubo un problema temporal al conectar con Finanzas. Intentá de nuevo en unos segundos." |

---

## 10. Evolución progresiva (post-v1)

Gracias a que el contrato separa **normalización → extracción → API de borradores → confirmación**:
- Se puede empezar con extracción híbrida simple (reglas + prompt JSON acotado a un LLM económico) sin riesgo financiero.
- Luego se pueden agregar notas de voz (transcripción a texto antes del paso 6) o fotos de tickets (OCR a texto antes del paso 6) sin modificar ni el contrato de borradores ni la lógica financiera de la API.
