# Referencia de API — Finanzas Familiares (v1)

Documentación oficial de endpoints, contratos de entrada, autenticación y códigos de error del backend v1.

---

## 1. Convenciones generales

- **Formato:** `Content-Type: application/json` para requests con body. Límite máximo de payload: `1 MiB` (`1_048_576` bytes).
- **Validación estricta:** Todos los schemas rechazan propiedades no declaradas (`additionalProperties: false`).
- **Identificadores:** UUID v4 (`string`).
- **Fechas:**
  - `date`: `YYYY-MM-DD`
  - `date-time`: ISO-8601 con zona horaria (ej. `2026-12-09T20:00:00Z`)
- **Monedas soportadas (`currencyCode`):** `UYU`, `USD`, `ARS`, `BRL`.
- **Autenticación:** Header `Authorization: Bearer <accessToken>` obligatorio en todos los endpoints excepto `/health`, `/ready`, `GET /auth/config`, `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `GET /invitations/:token` y `POST /invitations/:token/accept`.
- **Aislamiento por hogar:** El hogar activo (`householdId`) y el usuario (`userId`) se resuelven siempre desde la sesión autenticada en servidor; nunca se aceptan por body o query en recursos de negocio.
- **Formato estándar de errores:**
  ```json
  {
    "error": "ERROR_CODE",
    "message": "Descripción legible en español"
  }
  ```

---

## 2. Salud y disponibilidad

| Método | Ruta | Auth | Descripción | Respuesta exitosa |
| --- | --- | --- | --- | --- |
| `GET` | `/health` | No | Liveness check | `200 { "status": "ok" }` |
| `GET` | `/ready` | No | Readiness check (`SELECT 1` en PostgreSQL) | `200 { "status": "ready", "dependencies": { "database": "ok" } }` / `503` si la DB no responde |

---

## 3. Autenticación (`/auth`)

- **Cookie de refresh:** `finanzas_refresh` (`HttpOnly`, `SameSite=Strict`, `Path=/auth`, `Secure` en producción).
- **Rotación:** Cada `POST /auth/refresh` rota el refresh token. La reutilización de un token ya usado revoca la sesión (`REFRESH_TOKEN_REUSE_DETECTED`).

### `GET /auth/config`
- **Auth:** No.
- **Respuesta `200`:**
  ```json
  {
    "publicRegistrationEnabled": false
  }
  ```
  Refleja la variable de entorno `ALLOW_PUBLIC_REGISTRATION` (default `false`). Cuando se abra el registro público en producción, configurar `ALLOW_PUBLIC_REGISTRATION=true`.

### `POST /auth/register`
- **Auth:** No.
- **Rate limit:** 5 requests / 15 minutos.
- **Guardia:** Si `ALLOW_PUBLIC_REGISTRATION !== 'true'`, devuelve `403 PUBLIC_REGISTRATION_DISABLED`.
- **Body (`additionalProperties: false`):**
  ```json
  {
    "displayName": "Nombre",
    "email": "usuario@ejemplo.com",
    "password": "********",
    "householdName": "Mi Hogar",
    "baseCurrencyCode": "UYU",
    "timeZone": "America/Montevideo"
  }
  ```
  - `displayName`: `1..120` caracteres.
  - `email`: formato email, máx. `255` caracteres (único case-insensitive; `409 EMAIL_ALREADY_EXISTS` si ya existe).
  - `password`: `8..128` caracteres (no solo espacios).
  - `householdName`: `1..100` caracteres.
  - `baseCurrencyCode`: `UYU` | `USD` | `ARS` | `BRL` (opcional, default `UYU`).
  - `timeZone`: zona horaria IANA válida (opcional, default `America/Montevideo`).
- **Comportamiento:** En una única transacción crea `users`, `households`, `household_members` (`owner`), siembra las 14 categorías base del hogar (`11` de gasto + `3` de ingreso), registra auditoría y crea sesión.
- **Respuesta `201`:** Setea cookie `finanzas_refresh` y devuelve el mismo `AuthResponse` que `/auth/login`.

### `POST /auth/login`
- **Rate limit:** 5 requests / 15 minutos.
- **Body:**
  ```json
  {
    "email": "usuario@ejemplo.com",
    "password": "********",
    "householdId": "uuid (opcional; obligatorio si el usuario pertenece a más de un hogar)"
  }
  ```
- **Respuesta `200`:** Setea cookie `finanzas_refresh` y devuelve:
  ```json
  {
    "accessToken": "<jwt>",
    "tokenType": "Bearer",
    "expiresIn": 900,
    "user": { "id": "uuid", "email": "...", "displayName": "..." },
    "household": { "id": "uuid", "name": "...", "baseCurrencyCode": "UYU", "role": "owner" }
  }
  ```

### `POST /auth/refresh`
- **Rate limit:** 10 requests / 1 minuto.
- **Entrada:** Cookie `finanzas_refresh`.
- **Respuesta `200`:** Rota cookie `finanzas_refresh` y devuelve el mismo formato `AuthResponse` que `/auth/login`.

### `GET /auth/me`
- **Auth:** Bearer JWT.
- **Respuesta `200`:** `{ "user": {...}, "household": {...}, "sessionId": "uuid" }`.

### `PATCH /auth/me`
- **Auth:** Bearer JWT.
- **Body (`additionalProperties: false`):**
  ```json
  {
    "displayName": "Nuevo Nombre"
  }
  ```
  - `displayName`: `string` (`1..100` caracteres, se recorta con `trim()` y no puede quedar vacío; de lo contrario `400 VALIDATION_ERROR`).
- **Comportamiento:** Actualiza el `display_name` del usuario autenticado dentro de una transacción con lock (`FOR UPDATE`), verifica usuario activo (`401 USER_INACTIVE`) y registra auditoría en `users`.
- **Respuesta `200`:** `{ "user": { "id": "uuid", "email": "...", "displayName": "..." } }`.

### `POST /auth/logout`
- **Auth:** Bearer JWT.
- **Respuesta `200`:** Revoca la sesión en DB, limpia cookie `finanzas_refresh` y devuelve `{ "message": "Sesión cerrada correctamente" }`.

### `POST /auth/change-password`
- **Auth:** Bearer JWT.
- **Rate limit:** 5 requests / 15 minutos.
- **Body (`additionalProperties: false`):**
  ```json
  {
    "currentPassword": "********",
    "newPassword": "nueva-password-segura"
  }
  ```
  - `currentPassword`: `string` (mín. 1 carácter). Se verifica contra el hash Argon2 actual.
  - `newPassword`: `string` (8..128 caracteres, debe diferir de `currentPassword`).
- **Comportamiento:** Actualiza la contraseña, revoca el resto de las sesiones activas del usuario (manteniendo la sesión actual) y registra auditoría en `users`.
- **Respuesta `200`:** `{ "message": "Contraseña actualizada correctamente" }`.

---

## 3.1 Hogar y configuración (`/household`)

### `GET /household`
- **Auth:** Bearer JWT.
- **Respuesta `200`:** Datos del hogar activo, umbrales de alertas y lista de miembros:
  ```json
  {
    "data": {
      "id": "uuid",
      "name": "Familia",
      "baseCurrencyCode": "UYU",
      "timeZone": "America/Montevideo",
      "cardDueAlertDays": 3,
      "budgetAlertWarningPct": 80,
      "budgetAlertCriticalPct": 100,
      "whatsappAlertsEnabled": true,
      "createdAt": "2026-01-01T00:00:00.000Z",
      "updatedAt": "2026-12-27T08:00:00.000Z",
      "members": [
        {
          "id": "uuid",
          "userId": "uuid",
          "displayName": "Nombre",
          "email": "usuario@ejemplo.com",
          "role": "owner",
          "isActive": true,
          "joinedAt": "2026-01-01T00:00:00.000Z"
        }
      ]
    }
  }
  ```

### `PATCH /household`
- **Auth:** Bearer JWT.
- **Body (`additionalProperties: false`, al menos 1 campo):**
  - `name` (`string`)
  - `baseCurrencyCode` (`UYU` | `USD` | `ARS` | `BRL`)
  - `timeZone` (`string`, zona horaria IANA válida, ej. `America/Montevideo`)
  - `cardDueAlertDays` (`integer`, `0..30`)
  - `budgetAlertWarningPct` (`integer`, `1..100`)
  - `budgetAlertCriticalPct` (`integer`, `1..500`, debe ser `>= budgetAlertWarningPct` efectivo)
  - `whatsappAlertsEnabled` (`boolean`)
- **Comportamiento:** Actualiza la configuración del hogar y registra auditoría (`entityName: "households"`).
- **Respuesta `200`:** `{ "data": { ...mismo objeto completo del hogar con members... } }`.

### `GET /household/invitations`
- **Auth:** Bearer JWT (`owner` o `admin`; de lo contrario `403 HOUSEHOLD_ACCESS_DENIED`).
- **Respuesta `200`:** `{ "data": HouseholdInvitation[] }` (últimas 50, con `status` calculado: `active` | `used` | `expired` | `revoked` y `createdByName`).

### `POST /household/invitations`
- **Auth:** Bearer JWT (`owner` o `admin`).
- **Body (`additionalProperties: false`):**
  ```json
  {
    "role": "member",
    "invitedEmail": "persona@ejemplo.com",
    "expiresInDays": 7,
    "maxUses": 1
  }
  ```
  - `role`: `admin` | `member` (opcional, default `member`).
  - `invitedEmail`: `string | null` (opcional; si se envía vacío se trata como `null`).
  - `expiresInDays`: entero `1..30` (opcional, default `7`).
  - `maxUses`: entero `1..20` (opcional, default `1`).
- **Seguridad:** Solo se persiste `token_hash` (SHA-256 hex). El `inviteToken` en texto plano se devuelve únicamente al crear la invitación.
- **Respuesta `201`:** `{ "data": { "invitation": { ... }, "inviteToken": "...", "invitePath": "/unirse/<token>" } }`.

### `DELETE /household/invitations/:invitationId`
- **Auth:** Bearer JWT (`owner` o `admin`).
- **Comportamiento:** Revoca la invitación (`revoked_at = NOW()`) si pertenece al hogar y no estaba revocada (`404 INVITATION_NOT_FOUND` en caso contrario). Registra auditoría (`action: "void"`).
- **Respuesta `200`:** `{ "data": { ...invitation con status: "revoked"... } }`.

---

## 3.2 Invitaciones públicas (`/invitations`)

> Estos endpoints funcionan incluso con `ALLOW_PUBLIC_REGISTRATION=false`.

### `GET /invitations/:token`
- **Auth:** No.
- **Rate limit:** 30 requests / 15 minutos.
- **Errores:** `404 INVITATION_NOT_FOUND`, `410 INVITATION_REVOKED`, `410 INVITATION_EXPIRED`, `410 INVITATION_ALREADY_USED`.
- **Respuesta `200`:** `{ "data": { "householdName": "...", "role": "member", "invitedEmail": null, "expiresAt": "..." } }`.

### `POST /invitations/:token/accept`
- **Auth:** No.
- **Rate limit:** 5 requests / 15 minutos.
- **Body (`additionalProperties: false`):** `{ "displayName": "...", "email": "...", "password": "..." }`.
- **Errores:** `404 INVITATION_NOT_FOUND`, `410 INVITATION_REVOKED` / `INVITATION_EXPIRED` / `INVITATION_ALREADY_USED`, `400 INVITATION_EMAIL_MISMATCH` (si `invitedEmail` está definido y no coincide), `409 EMAIL_ALREADY_EXISTS` (multi-hogar planificado en próxima versión), `400 INVALID_DISPLAY_NAME` / `INVALID_PASSWORD`.
- **Comportamiento:** Bloquea la invitación (`FOR UPDATE`), valida vigencia y usos, crea usuario + membresía con el rol de la invitación, incrementa `uses_count`, audita y crea sesión.
- **Respuesta `201`:** Setea cookie `finanzas_refresh` y devuelve `AuthResponse`.

---

## 4. Cuentas (`/accounts`)

- **Tipos de cuenta (`accountType`):** `cash`, `bank`, `digital_wallet`, `credit_card`, `investment`, `other`.

| Método | Ruta | Query / Params | Body (campos obligatorios en **negrita**) | Respuesta |
| --- | --- | --- | --- | --- |
| `GET` | `/accounts` | `accountType`, `currencyCode`, `includeInactive` (bool, default `false`) | — | `200 { "data": [...] }` |
| `GET` | `/accounts/:accountId` | `accountId` (UUID) | — | `200 { "data": {...} }` |
| `POST` | `/accounts` | — | **`name`**, **`accountType`**, **`currencyCode`**, `institution`, `holderUserId`, `openingBalance`, `openingBalanceDate` (`date`), `creditLimit`, `includeInNetWorth`, `statementClosingDay` (1–31), `paymentDueDay` (1–31), `paymentDueMonthOffset` (0–2), `notes` | `201 { "data": {...} }` |
| `PATCH` | `/accounts/:accountId` | `accountId` (UUID) | Al menos 1 campo: `name`, `institution`, `holderUserId`, `creditLimit`, `includeInNetWorth`, `isActive`, `statementClosingDay`, `paymentDueDay`, `paymentDueMonthOffset`, `notes` | `200 { "data": {...} }` |

---

## 5. Categorías (`/categories`)

- **Tipos de categoría (`categoryType`):** `income`, `expense`.
- Las categorías iniciales se asignaron al hogar (`migration 025`) y son editables/borrables. Si una categoría tiene movimientos, presupuestos, recurrentes o subcategorías asociadas, `DELETE` devuelve `409 CATEGORY_IN_USE` y se debe desactivar.

| Método | Ruta | Query / Params | Body (campos obligatorios en **negrita**) | Respuesta |
| --- | --- | --- | --- | --- |
| `GET` | `/categories` | `categoryType` (`income` \| `expense`), `includeInactive` (bool, default `false`) | — | `200 { "data": [...] }` |
| `GET` | `/categories/:categoryId` | `categoryId` (UUID) | — | `200 { "data": {...} }` |
| `POST` | `/categories` | — | **`name`**, **`categoryType`**, `parentId` (UUID \| null), `sortOrder` (int) | `201 { "data": {...} }` |
| `PATCH` | `/categories/:categoryId` | `categoryId` (UUID) | Al menos 1 campo: `name`, `parentId`, `sortOrder`, `isActive` | `200 { "data": {...} }` |
| `DELETE` | `/categories/:categoryId` | `categoryId` (UUID) | — | `204` (o `409 CATEGORY_IN_USE`) |

---

## 5.1 Etiquetas (`/tags`)

- Etiquetas libres por hogar para agrupar y filtrar movimientos transversalmente.
- **Colores válidos (`color`):** `blue` (default), `emerald`, `rose`, `amber`, `violet`, `cyan`, `slate`.
- **Nombre (`name`):** `string` de `1..40` caracteres (se normaliza eliminando prefijos `#` y espacios redundantes; único por hogar sin distinguir mayúsculas/minúsculas).

| Método | Ruta | Query / Params | Body (campos obligatorios en **negrita**) | Respuesta |
| --- | --- | --- | --- | --- |
| `GET` | `/tags` | — | — | `200 { "data": [...] }` |
| `POST` | `/tags` | — | **`name`** (`1..40`), `color` (opcional, default `"blue"`) | `201 { "data": {...} }` |
| `PATCH` | `/tags/:tagId` | `tagId` (UUID) | Al menos 1 campo: `name` (`1..40`), `color` | `200 { "data": {...} }` |
| `DELETE` | `/tags/:tagId` | `tagId` (UUID) | — | `204` (sin contenido) |

- **Formato de elemento (`Tag`):**
  ```json
  {
    "id": "uuid",
    "name": "vacaciones",
    "color": "emerald",
    "usageCount": 4,
    "createdAt": "2026-12-27T09:00:00.000Z"
  }
  ```

---

## 6. Transacciones (`/transactions`)

- **Tipos (`transactionType`):** `income`, `expense`, `transfer`.
- **Estados al crear (`status`):** `pending`, `posted`. En consultas también existe `void`.
- **Cuotas (`installmentsCount`):** entero entre `1` y `240` (solo aplicable a compras con tarjeta de crédito).
- **Etiquetas (`tags` / `tagIds`):** cada transacción devuelta incluye `tags: [{ "id": "uuid", "name": "string", "color": "blue" }]`. En `POST` y `PATCH` se puede enviar `tagIds` (array de UUIDs únicos del hogar, máx. `10`).

### `GET /transactions`
- **Query:** `accountId`, `categoryId`, `transactionType`, `status` (`pending` \| `posted` \| `void`), `occurredFrom` (`date`), `occurredTo` (`date`), `search` (`string`, `1..100`, busca en descripción, notas, categoría, cuentas y nombres de etiquetas), `tagId` (UUID de etiqueta), `limit` (1–100, default 50), `offset` (>= 0, default 0).

### `GET /transactions/:transactionId`
- **Respuesta `200`:** `{ "data": {...} }` (incluye `tags`).

### `POST /transactions`
Acepta dos variantes mutuamente excluyentes (`oneOf`):

**Variante A — Ingreso o gasto (`income` | `expense`):**
```json
{
  "transactionType": "expense",
  "accountId": "uuid",
  "categoryId": "uuid",
  "amount": 350,
  "occurredAt": "2026-12-09T18:30:00Z",
  "description": "Combustible",
  "notes": null,
  "status": "posted",
  "exchangeRateToBase": 40.5,
  "installmentsCount": 1,
  "tagIds": ["uuid-etiqueta"]
}
```
- **Obligatorios:** `transactionType`, `accountId`, `amount` (> 0), `categoryId`.
- **Opcionales:** `occurredAt`, `description`, `notes`, `status`, `exchangeRateToBase`, `installmentsCount`, `tagIds` (`uuid[]`, únicos, máx. `10`).

**Variante B — Transferencia (`transfer`):**
```json
{
  "transactionType": "transfer",
  "accountId": "uuid-origen",
  "transferAccountId": "uuid-destino",
  "amount": 2000,
  "transferAmount": 2000,
  "occurredAt": "2026-12-09T18:30:00Z",
  "description": "Transferencia a ahorro",
  "notes": null,
  "status": "posted",
  "exchangeRateToBase": 40.5,
  "transferExchangeRateToBase": 40.5,
  "tagIds": ["uuid-etiqueta"]
}
```
- **Obligatorios:** `transactionType` (`"transfer"`), `accountId`, `amount` (> 0), `transferAccountId` (distinta de `accountId`), `transferAmount` (> 0).
- **Opcionales:** `occurredAt`, `description`, `notes`, `status`, `exchangeRateToBase`, `transferExchangeRateToBase`, `tagIds` (`uuid[]`, únicos, máx. `10`).
- **Idempotencia (opcional):** Header `Idempotency-Key` (1–128 caracteres visibles sin espacios extremos, con alcance por `householdId`).
  - Primera ejecución: crea la transacción y devuelve `201`.
  - Reintento con la misma `Idempotency-Key` y el mismo payload: devuelve `200` con la transacción originalmente creada (sin duplicar).
  - Reutilización de la misma `Idempotency-Key` con un payload distinto: devuelve `409` (`IDEMPOTENCY_KEY_CONFLICT`).
- **Respuesta:** `201` (creada) o `200` (replay idempotente).

### `PATCH /transactions/:transactionId`
- **Body (al menos 1 campo):** `accountId`, `amount`, `occurredAt`, `description`, `notes`, `status`, `exchangeRateToBase`, `categoryId`, `installmentsCount` (`integer`, `1..240`, solo en compras con tarjeta; en otros movimientos devuelve `400 INVALID_INSTALLMENTS`), `transferAccountId`, `transferAmount`, `transferExchangeRateToBase`, `tagIds` (`uuid[]`, únicos, máx. `10`; enviar `[]` quita todas las etiquetas; actualizar únicamente `tagIds` también está permitido en transacciones vinculadas a pagos de tarjeta).
- **Compras con tarjeta (`creditCardPurchaseId`, `migration 028`):**
  - Metadata (`categoryId`, `description`, `notes`, `tagIds`): siempre editable, incluso si los resúmenes asociados ya tienen pagos aplicados.
  - Edición financiera (`amount`, `occurredAt`, `installmentsCount`, `exchangeRateToBase`): actualiza la compra **in-place** (`public.update_credit_card_purchase_auto`) y recalcula cuotas y resúmenes atómicamente (eliminando resúmenes viejos que queden con 0 cuotas y 0 pagos). Si algún resumen **viejo afectado o destino** ya tiene pagos aplicados, devuelve `409 CREDIT_CARD_PURCHASE_HAS_STATEMENT_PAYMENTS`.
  - Cambiar tarjeta (`accountId`) o estado (`status`) devuelve `409 TRANSACTION_REQUIRES_SPECIALIZED_OPERATION`.
- **Aportes a objetivos de ahorro (`savings_goal_contributions`):** permite editar solo `description`, `notes` y `tagIds`; rechaza cambios financieros/estructurales (incluido `categoryId` y `transfer*`) con `409 TRANSACTION_REQUIRES_SPECIALIZED_OPERATION`.
- **Respuesta `200`:** `{ "data": {...} }`.

### `POST /transactions/:transactionId/void`
- **Body:** `{ "reason": "string (1..1000)" }`.
- **Compras con tarjeta (`migration 026`):** permite anular si ningún estado de cuenta afectado tiene pagos aplicados; elimina sus `credit_card_installments`, borra los estados de cuenta que queden vacíos (0 cuotas y 0 pagos) y conserva la fila de `credit_card_purchases` (FK de `transaction_idempotency_keys`). Si algún resumen afectado ya tiene pagos, devuelve `409 CREDIT_CARD_PURCHASE_HAS_STATEMENT_PAYMENTS`.
- **Respuesta `200`:** `{ "data": {...} }`.

---

## 7. Tarjetas de crédito (`/credit-cards`)

| Método | Ruta | Query / Params | Body | Respuesta |
| --- | --- | --- | --- | --- |
| `GET` | `/credit-cards` | `currencyCode`, `includeInactive` (default `false`) | — | `200 { "data": [...] }` |
| `GET` | `/credit-cards/installments-projection` | `months` (int `3..12`, default `6`) | — | `200 { "data": {...} }` (proyección mensual de cuotas impagas por tarjeta) |
| `GET` | `/credit-cards/:cardAccountId` | `cardAccountId` (UUID) | — | `200 { "data": {...} }` |
| `GET` | `/credit-cards/:cardAccountId/statements` | `status`, `dueFrom`, `dueTo`, `limit`, `offset` | — | `200` (listado paginado) |
| `GET` | `/credit-cards/:cardAccountId/statements/:statementId` | `cardAccountId`, `statementId` | — | `200` (estado, cuotas y pagos/créditos; cada ítem de `payments` incluye `transactionType`: `transfer` \| `income`) |
| `POST` | `/credit-cards/:cardAccountId/payments` | `cardAccountId` (UUID) | **`sourceAccountId`**, **`amount`** (> 0), `exchangeRateToBase`, `sourceAmount`, `sourceExchangeRateToBase`, `occurredAt`, `notes` | `201` |

### Pagos de tarjeta desde cuentas de débito del mismo banco/titular y multimoneda (`migration 030`)
- La cuenta de origen (`sourceAccountId`) debe ser **activa**, de tipo **`bank`**, del **mismo banco (`institution` normalizada)** y del **mismo titular (`holder_user_id`)** que la tarjeta de crédito.
- **Misma moneda (`USD → USD` / `UYU → UYU`):** `exchangeRateToBase` es opcional; si se omite en moneda extranjera, la API busca la última cotización vigente en `exchange_rates` para `occurredAt`.
- **Distinta moneda (`USD ↔ UYU`, etc.):** acepta `sourceAmount` y `sourceExchangeRateToBase` (si se omite `sourceAmount`, se calcula a partir de `amount * cardExchangeRate / sourceExchangeRate`). La imputación a estados de cuenta (`credit_card_statement_payments`) y el saldo a favor (`unapplied_advances`) siempre se contabilizan en la moneda de la tarjeta (`transfer_amount`).

### Créditos e ingresos en tarjetas de crédito (`migration 029`)
- Todo movimiento **`income`** en estado **`posted`** registrado sobre una cuenta `credit_card` (en la misma moneda de la tarjeta) se imputa automáticamente como crédito en `credit_card_statement_payments` vía `public.sync_credit_card_income_credit`:
  - **Prioridad de imputación:** primero al estado de cuenta cuyo vencimiento corresponde al ciclo de cierre de `occurredAt` (`due_date >= cycle_due_date`, según `households.time_zone` y ciclo de la tarjeta).
  - **Sobregiro / excedente:** el remanente queda contabilizado en `unapplied_advances` y se aplica automáticamente a los estados de cuenta posteriores (existentes o que se generen/crezcan en el futuro).
  - **Aislamiento:** estricto por `account_id` y `currency_code` (ej. `Itaú Crédito USD` ≠ `Itaú Crédito UYU`).
  - **Edición y anulación:** al ejecutar `PATCH /transactions/:transactionId` o `POST /transactions/:transactionId/void` sobre un `income` de tarjeta, las imputaciones previas se limpian y se recalculan atómicamente, re-aplicando cualquier otro saldo a favor disponible a los resúmenes liberados.
- El detalle `GET /credit-cards/:cardAccountId/statements/:statementId` expone `transactionType` (`"transfer"` o `"income"`) en cada registro de `payments` y usa `COALESCE(transfer_amount, amount)` como `transferAmount`.

### `GET /credit-cards/installments-projection`
- **Query (`additionalProperties: false`):** `months` (entero `3..12`, default `6`).
- **Comportamiento:** Proyecta las cuotas impagas de compras publicadas (`posted`) para `months` meses calendario consecutivos a partir del mes actual según la zona horaria del hogar, excluyendo estados de cuenta ya pagados (`paid`).
- **Respuesta `200`:**
  ```json
  {
    "data": {
      "baseCurrencyCode": "UYU",
      "monthsCount": 6,
      "totalCommittedBase": "42500.00",
      "hasUnconverted": false,
      "months": [
        {
          "month": "2026-12",
          "totalBase": "8500.00",
          "installmentsCount": 3,
          "hasUnconverted": false,
          "byCard": [
            {
              "accountId": "uuid",
              "accountName": "Visa Itaú",
              "currencyCode": "UYU",
              "amount": "8500.00",
              "amountBase": "8500.00",
              "installmentsCount": 3
            }
          ]
        }
      ]
    }
  }
  ```

---

## 8. Presupuestos (`/budgets`)

| Método | Ruta | Query / Params | Body (obligatorios en **negrita**) | Respuesta |
| --- | --- | --- | --- | --- |
| `GET` | `/budgets` | `categoryId`, `includeInactive`, `periodFrom` (`date`), `periodTo` (`date`), `limit`, `offset` | — | `200` (con ejecución) |
| `GET` | `/budgets/:budgetId` | `budgetId` (UUID) | — | `200 { "data": {...} }` |
| `POST` | `/budgets` | — | **`categoryId`** (debe ser `expense`), **`periodStart`**, **`periodEnd`**, **`amount`**, **`currencyCode`**, `name`, `exchangeRateToBase`, `notes` | `201 { "data": {...} }` |
| `PATCH` | `/budgets/:budgetId` | `budgetId` (UUID) | Al menos 1 campo: `name`, `categoryId`, `periodStart`, `periodEnd`, `amount`, `currencyCode`, `exchangeRateToBase`, `notes`, `isActive` | `200 { "data": {...} }` |

---

## 9. Objetivos de ahorro (`/savings-goals`)

| Método | Ruta | Query / Params | Body (obligatorios en **negrita**) | Respuesta |
| --- | --- | --- | --- | --- |
| `GET` | `/savings-goals` | `status`, `limit`, `offset` | — | `200` |
| `POST` | `/savings-goals` | — | **`name`**, **`targetAmount`**, **`currencyCode`**, `description`, `targetDate` | `201 { "data": {...} }` |
| `GET` | `/savings-goals/:goalId` | `goalId` (UUID) | — | `200 { "data": {...} }` |
| `PATCH` | `/savings-goals/:goalId` | `goalId` (UUID) | Al menos 1 campo: `name`, `description`, `targetAmount`, `currencyCode`, `targetDate`, `status` | `200 { "data": {...} }` |
| `GET` | `/savings-goals/:goalId/contributions` | `status`, `limit`, `offset` | — | `200` |
| `POST` | `/savings-goals/:goalId/contributions` | `goalId` (UUID) | **`sourceAccountId`**, **`destinationAccountId`**, **`amount`**, `sourceAmount`, `exchangeRateToBase`, `transferExchangeRateToBase`, `occurredAt`, `notes` | `201` |
| `POST` | `/savings-goals/:goalId/contributions/:contributionId/void` | `goalId`, `contributionId` | **`reason`** | `200` |

---

## 10. Transacciones recurrentes (`/recurring-transactions`)

| Método | Ruta | Query / Params | Body (obligatorios en **negrita**) | Respuesta |
| --- | --- | --- | --- | --- |
| `GET` | `/recurring-transactions` | `accountId`, `categoryId`, `transactionType`, `frequency`, `includeInactive`, `nextOccurrenceFrom`, `nextOccurrenceTo`, `limit`, `offset` | — | `200` |
| `POST` | `/recurring-transactions` | — | **`transactionType`**, **`description`**, **`amount`**, **`accountId`**, **`categoryId`**, **`frequency`**, **`startDate`**, `intervalValue`, `endDate` | `201 { "data": {...} }` |
| `GET` | `/recurring-transactions/:recurringTransactionId` | `recurringTransactionId` | — | `200 { "data": {...} }` |
| `PATCH` | `/recurring-transactions/:recurringTransactionId` | `recurringTransactionId` | Al menos 1 campo: `transactionType`, `description`, `amount`, `accountId`, `categoryId`, `frequency`, `intervalValue`, `startDate`, `endDate`, `isActive` | `200 { "data": {...} }` |
| `POST` | `/recurring-transactions/execute` | — | — | `200 { "data": {...} }` |
| `GET` | `/recurring-transactions/executions` | `recurringTransactionId`, `status`, `scheduledDateFrom`, `scheduledDateTo`, `limit`, `offset` | — | `200` |
| `GET` | `/recurring-transactions/executions/:executionId` | `executionId` | — | `200 { "data": {...} }` |
| `GET` | `/recurring-transactions/:recurringTransactionId/executions` | `recurringTransactionId`, `status`, `scheduledDateFrom`, `scheduledDateTo`, `limit`, `offset` | — | `200` |

---

## 11. Cotizaciones (`/exchange-rates`)

| Método | Ruta | Query / Params | Body (obligatorios en **negrita**) | Respuesta |
| --- | --- | --- | --- | --- |
| `GET` | `/exchange-rates` | `fromCurrencyCode`, `toCurrencyCode`, `effectiveFrom`, `effectiveTo`, `limit`, `offset` | — | `200` |
| `GET` | `/exchange-rates/:exchangeRateId` | `exchangeRateId` | — | `200 { "data": {...} }` |
| `POST` | `/exchange-rates` | — | **`fromCurrencyCode`**, **`toCurrencyCode`**, **`effectiveDate`**, **`rate`** (> 0), **`source`**, `notes` | `201 { "data": {...} }` |
| `PATCH` | `/exchange-rates/:exchangeRateId` | `exchangeRateId` | Al menos 1 campo: `fromCurrencyCode`, `toCurrencyCode`, `effectiveDate`, `rate`, `source`, `notes` | `200 { "data": {...} }` |
| `DELETE` | `/exchange-rates/:exchangeRateId` | `exchangeRateId` (UUID) | — | `204` (sin contenido; `404 EXCHANGE_RATE_NOT_FOUND` si no existe; registra auditoría `delete`) |

---

## 12. Dashboard (`/dashboard`) y Auditoría (`/audit`)

| Método | Ruta | Query | Respuesta |
| --- | --- | --- | --- |
| `GET` | `/dashboard/summary` | `from` (`YYYY-MM-DD`), `to` (`YYYY-MM-DD`) | `200 { "data": {...} }` (flujo de caja, patrimonio neto, saldos por cuenta, deuda de tarjetas, próximos vencimientos a 30 días) |
| `GET` | `/dashboard/available-balance` | — | `200 { "data": {...} }` (saldo disponible real descontando tarjetas por pagar y gastos recurrentes restantes del mes) |
| `GET` | `/dashboard/trends` | `months` (int `3..12`, default `6`) | `200 { "data": {...} }` (flujo mensual histórico, evolución del patrimonio neto y comparativa de gastos por categoría mes actual vs anterior) |
| `GET` | `/dashboard/alerts` | `cardDueDays` (`0..30`), `warningPct` (`1..100`), `criticalPct` (`1..500`) — todos opcionales | `200 { "data": {...} }` (alertas de vencimientos de tarjetas y ejecución de presupuestos según umbrales del hogar o overrides) |
| `GET` | `/audit` | `limit`, `offset` (int `>= 0`), `cursor`, `action`, `entityName`, `createdFrom` (`date`), `createdTo` (`date`) | `200` (listado paginado por `offset` o `cursor` retrocompatible; devuelve `pagination: { limit, offset, total, hasMore, nextCursor }`; filtros de fecha evaluados en la zona horaria del hogar) |

### `GET /dashboard/available-balance`
- **Auth:** Bearer JWT (sin parámetros requeridos).
- **Comportamiento:** Calcula el saldo **Disponible real** del mes en curso según la zona horaria del hogar: suma de cuentas líquidas activas incluidas en patrimonio (`cash`, `bank`, `digital_wallet`) menos estados de cuenta de tarjeta con vencimiento hasta fin de mes y gastos recurrentes activos con `next_occurrence` entre hoy y fin de mes (`availableRealBase = liquidBalanceBase - pendingCardStatementsThisMonthBase - remainingRecurringExpensesBase`). También informa el total de todos los estados de tarjeta impagos (`pendingCardStatementsAllBase`) para simulación interactiva.
- **Respuesta `200`:**
  ```json
  {
    "data": {
      "baseCurrencyCode": "UYU",
      "evaluatedAt": "2026-12-27T09:30:00.000Z",
      "monthEnd": "2026-12-31",
      "liquidBalanceBase": "150000.00",
      "liquidAccountCount": 3,
      "unconvertedLiquidCount": 0,
      "pendingCardStatementsThisMonthBase": "25000.00",
      "pendingStatementsThisMonthCount": 1,
      "pendingCardStatementsAllBase": "40000.00",
      "pendingStatementsAllCount": 2,
      "hasUnconvertedCards": false,
      "remainingRecurringExpensesBase": "12000.00",
      "remainingRecurringCount": 2,
      "hasUnconvertedRecurring": false,
      "availableRealBase": "113000.00"
    }
  }
  ```

### `GET /dashboard/trends`
- **Query (`additionalProperties: false`):** `months` (entero `3..12`, default `6`).
- **Respuesta `200`:**
  ```json
  {
    "data": {
      "baseCurrencyCode": "UYU",
      "monthsCount": 6,
      "monthlyCashFlow": [
        {
          "month": "2026-07",
          "income": "120000.00",
          "expenses": "85000.00",
          "savings": "35000.00",
          "savingsRate": 29.17
        }
      ],
      "netWorthHistory": [
        {
          "month": "2026-07",
          "assets": "500000.00",
          "liabilities": "45000.00",
          "netWorth": "455000.00",
          "conversionStatus": "complete"
        }
      ],
      "categoryComparison": {
        "currentMonth": "2026-12",
        "previousMonth": "2026-11",
        "categories": [
          {
            "categoryId": "uuid",
            "categoryName": "Supermercado",
            "currentAmount": "24000.00",
            "previousAmount": "21000.00",
            "deltaAmount": "3000.00",
            "deltaPercentage": 14.29
          }
        ]
      }
    }
  }
  ```

### `GET /dashboard/alerts`
- **Query opcional (`additionalProperties: false`):** `cardDueDays` (`0..30`), `warningPct` (`1..100`), `criticalPct` (`1..500`). Si se omiten, se usan los valores guardados en el hogar.
- **Respuesta `200`:**
  ```json
  {
    "data": {
      "settings": {
        "cardDueAlertDays": 3,
        "budgetAlertWarningPct": 80,
        "budgetAlertCriticalPct": 100,
        "whatsappAlertsEnabled": true
      },
      "baseCurrencyCode": "UYU",
      "evaluatedAt": "2026-12-27T13:00:00.000Z",
      "cardDueAlerts": [
        {
          "statementId": "uuid",
          "accountId": "uuid",
          "accountName": "Visa Itaú",
          "dueDate": "2026-12-30",
          "daysUntilDue": 3,
          "currencyCode": "UYU",
          "outstandingAmount": "12500.00",
          "outstandingAmountBase": "12500.00",
          "paymentStatus": "unpaid",
          "severity": "due_soon"
        }
      ],
      "budgetAlerts": [
        {
          "budgetId": "uuid",
          "name": "Supermercado",
          "categoryId": "uuid",
          "categoryName": "Supermercado",
          "periodStart": "2026-12-01",
          "periodEnd": "2026-12-31",
          "currencyCode": "UYU",
          "amountBase": "20000.00",
          "spentAmountBase": "17500.00",
          "executionPercentage": 87.5,
          "severity": "warning"
        }
      ]
    }
  }
  ```
  - `cardDueAlerts[].severity`: `"overdue"` si `daysUntilDue < 0`, o `"due_soon"` en caso contrario.
  - `budgetAlerts[].severity`: `"critical"` si `executionPercentage >= criticalPct`, o `"warning"` si `>= warningPct`.

---

## 13. Catálogo de códigos de error

Fuente: `api/src/errors/error-codes.ts`.

- **HTTP / Genéricos:** `VALIDATION_ERROR` (400), `REQUEST_ERROR` (4xx), `UNSUPPORTED_MEDIA_TYPE` (415), `RATE_LIMIT_EXCEEDED` (429), `INTERNAL_SERVER_ERROR` (500).
- **Autenticación y hogar:** `INVALID_CREDENTIALS`, `INVALID_CURRENT_PASSWORD`, `PASSWORD_UNCHANGED`, `PUBLIC_REGISTRATION_DISABLED`, `EMAIL_ALREADY_EXISTS`, `INVALID_DISPLAY_NAME`, `INVALID_PASSWORD`, `UNAUTHORIZED`, `INVALID_TOKEN`, `SESSION_EXPIRED`, `USER_INACTIVE`, `REFRESH_TOKEN_MISSING`, `INVALID_REFRESH_TOKEN`, `REFRESH_TOKEN_REUSE_DETECTED`, `HOUSEHOLD_ACCESS_DENIED`, `HOUSEHOLD_NOT_FOUND`, `NO_HOUSEHOLD_MEMBERSHIP`, `HOUSEHOLD_SELECTION_REQUIRED`, `INVALID_HOUSEHOLD_NAME`, `INVALID_HOUSEHOLD_TIME_ZONE`, `INVALID_HOUSEHOLD_CURRENCY`, `INVALID_HOUSEHOLD_ALERT_SETTINGS`, `INVITATION_NOT_FOUND`, `INVITATION_EXPIRED`, `INVITATION_REVOKED`, `INVITATION_ALREADY_USED`, `INVITATION_EMAIL_MISMATCH`, `INVALID_INVITATION_ROLE`, `INVALID_INVITATION_EXPIRY`, `INVITATION_ROLE_FORBIDDEN`.
- **Cuentas:** `ACCOUNT_NOT_FOUND`, `ACCOUNT_INACTIVE`, `ACCOUNT_HOLDER_NOT_FOUND`, `INVALID_ACCOUNT_NAME`, `INVALID_ACCOUNT_CURRENCY`, `INVALID_ACCOUNT_CREDIT_CARD_CONFIGURATION`.
- **Categorías:** `CATEGORY_NOT_FOUND`, `CATEGORY_TYPE_MISMATCH`, `CATEGORY_ALREADY_EXISTS`, `CATEGORY_PARENT_NOT_FOUND`, `CATEGORY_PARENT_INACTIVE`, `CATEGORY_PARENT_TYPE_MISMATCH`, `INVALID_CATEGORY_NAME`, `CATEGORY_SYSTEM_READ_ONLY`, `CATEGORY_PARENT_CYCLE`, `CATEGORY_HAS_ACTIVE_DESCENDANTS`.
- **Etiquetas:** `TAG_NOT_FOUND`, `TAG_ALREADY_EXISTS`, `INVALID_TAG_NAME`, `INVALID_TAG_IDS`.
- **Transacciones:** `TRANSACTION_NOT_FOUND`, `TRANSACTION_ALREADY_VOID`, `INVALID_INSTALLMENTS`, `INVALID_TRANSFER_ACCOUNTS`, `TRANSFER_ACCOUNT_NOT_FOUND`, `TRANSFER_ACCOUNT_INACTIVE`, `TRANSFER_EXCHANGE_RATE_MISMATCH`, `INVALID_TRANSACTION_DATE_RANGE`, `INVALID_TRANSACTION_UPDATE_FIELDS`, `TRANSACTION_REQUIRES_SPECIALIZED_OPERATION`, `INVALID_TRANSACTION_VOID_REASON`, `INVALID_IDEMPOTENCY_KEY`, `IDEMPOTENCY_KEY_CONFLICT`.
- **Monedas y cotizaciones:** `EXCHANGE_RATE_NOT_FOUND`, `EXCHANGE_RATE_REQUIRED`, `INVALID_EXCHANGE_RATE`, `CURRENCY_MISMATCH`, `EXCHANGE_RATE_ALREADY_EXISTS`, `INVALID_EXCHANGE_RATE_CURRENCY_PAIR`, `INVALID_EXCHANGE_RATE_DATE_RANGE`, `INVALID_EXCHANGE_RATE_SOURCE`.
- **Tarjetas de crédito:** `CREDIT_CARD_NOT_FOUND`, `CREDIT_CARD_INACTIVE`, `CREDIT_CARD_EXPENSE_MUST_BE_POSTED`, `CREDIT_CARD_STATEMENT_NOT_FOUND`, `CREDIT_CARD_PURCHASE_HAS_STATEMENT_PAYMENTS`, `INVALID_DUE_DATE_RANGE`, `INVALID_PAYMENT_AMOUNT`, `INVALID_SOURCE_ACCOUNT`, `SOURCE_ACCOUNT_NOT_FOUND`, `SOURCE_ACCOUNT_INACTIVE`, `USE_CREDIT_CARD_PAYMENT`.
- **Presupuestos:** `BUDGET_NOT_FOUND`, `BUDGET_ALREADY_EXISTS`, `INVALID_BUDGET_DATE_RANGE`, `INVALID_BUDGET_NAME`, `BUDGET_CATEGORY_MUST_BE_EXPENSE`.
- **Objetivos de ahorro:** `SAVINGS_GOAL_NOT_FOUND`, `INVALID_SAVINGS_GOAL_NAME`, `INVALID_SAVINGS_GOAL_TARGET_AMOUNT`, `SAVINGS_GOAL_CURRENCY_IMMUTABLE`, `SAVINGS_GOAL_CANNOT_COMPLETE`, `SAVINGS_GOAL_COMPLETED`, `SAVINGS_GOAL_CANCELLED`, `SAVINGS_GOAL_NOT_ACTIVE`, `INVALID_SAVINGS_GOAL_ACCOUNTS`, `SAVINGS_GOAL_ACCOUNT_TYPE_NOT_SUPPORTED`, `INVALID_SAVINGS_GOAL_CONTRIBUTION_AMOUNT`, `SAVINGS_GOAL_CONTRIBUTION_NOT_FOUND`, `SAVINGS_GOAL_CONTRIBUTION_ALREADY_VOID`, `SAVINGS_GOAL_CONTRIBUTION_TRANSFER_INVALID`, `INVALID_SAVINGS_GOAL_VOID_REASON`.
- **Recurrentes y auditoría:** `RECURRING_TRANSACTION_NOT_FOUND`, `INVALID_RECURRING_TRANSACTION_DESCRIPTION`, `INVALID_RECURRING_TRANSACTION_AMOUNT`, `INVALID_RECURRING_TRANSACTION_INTERVAL`, `INVALID_RECURRING_TRANSACTION_DATE_RANGE`, `RECURRING_TRANSACTION_ACCOUNT_TYPE_NOT_SUPPORTED`, `INVALID_AUDIT_CURSOR`.
