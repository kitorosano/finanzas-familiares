# Alcance y cierre del Backend v1 — Finanzas Familiares

Este documento congela el alcance del **backend v1** antes de avanzar con la implementación de la integración WhatsApp + n8n y la aplicación web. Su objetivo es dejar explícito qué está completo, qué ajustes mínimos de integración se incorporan antes del cierre y qué queda fuera de alcance para versiones posteriores.

---

## 1. Principio rector

PostgreSQL es la **fuente única de verdad** y la API Fastify concentra toda la lógica de negocio, validaciones, permisos, auditoría y persistencia. Ningún canal externo (WhatsApp/n8n ni la aplicación web) debe escribir directamente en PostgreSQL ni replicar reglas financieras por su cuenta.

---

## 2. Alcance funcional ya implementado en v1

El backend cuenta con 11 módulos de negocio, infraestructura de observabilidad básica y 21 migraciones SQL versionadas (`001_initial_schema.sql` a `021_recurring_transaction_executions.sql`):

| Módulo | Prefijo | Estado |
| --- | --- | --- |
| Autenticación y sesiones | `/auth` | Implementado (JWT HS256 + refresh token rotativo en cookie `HttpOnly` + revocación inmediata en DB) |
| Auditoría | `/audit` | Implementado (consulta paginada por cursor con filtros por acción y entidad) |
| Cuentas | `/accounts` | Implementado (CRUD parcial, saldos, multimoneda, titular, configuración de tarjetas) |
| Categorías | `/categories` | Implementado (globales de sistema + personalizadas del hogar, jerarquía, tipo ingreso/gasto) |
| Transacciones | `/transactions` | Implementado (ingresos, gastos, transferencias, cuotas en tarjeta, conversión a moneda base, edición y anulación `void`) |
| Tarjetas de crédito | `/credit-cards` | Implementado (listado, detalle, estados de cuenta, cuotas, pagos y adelantos) |
| Presupuestos | `/budgets` | Implementado (CRUD, ejecución por período y jerarquía de categorías, snapshot de moneda base) |
| Objetivos de ahorro | `/savings-goals` | Implementado (CRUD, aportes atómicos con transferencia asociada y anulación lógica) |
| Transacciones recurrentes | `/recurring-transactions` | Implementado (CRUD, frecuencias, ejecución idempotente de vencidas, historial y reintentos) |
| Cotizaciones | `/exchange-rates` | Implementado (CRUD de tipos de cambio históricos, prevención de duplicados, tasas inversas) |
| Dashboard financiero | `/dashboard` | Implementado (`GET /dashboard/summary`: flujo de caja, patrimonio neto, deuda de tarjetas, próximos vencimientos) |
| Salud y disponibilidad | `/health`, `/ready` | Implementado (liveness + readiness contra PostgreSQL) |

---

## 3. Ajustes mínimos acordados para cerrar v1 (habilitadores de integración)

Antes de etiquetar `v1.0.0`, se acuerdan únicamente los siguientes cambios acotados para dar soporte seguro a la integración WhatsApp Cloud API + n8n:

1. **Idempotencia en `POST /transactions` (migración `022`):**
   - Soportar header opcional `Idempotency-Key` (string acotado de 1–128 caracteres) con alcance por `household_id`.
   - Persistir el resultado de la operación creada (`transaction_id`, `credit_card_purchase_id`) junto con el hash SHA-256 del payload normalizado.
   - Ante un reintento con la misma `Idempotency-Key` y mismo payload, devolver `200` con la transacción ya creada sin duplicar movimientos.
   - Ante reutilización de la misma `Idempotency-Key` con payload distinto, rechazar con `409` (`IDEMPOTENCY_KEY_CONFLICT`).
2. **Corrección de despliegue en `api/compose.yml`:**
   - Declarar las variables obligatorias exigidas por `api/src/config/env.ts` que faltaban en `api/compose.yml`:
     - `JWT_ACCESS_SECRET`
     - `REFRESH_TOKEN_PEPPER`
     - `ACCESS_TOKEN_TTL_SECONDS`
     - `REFRESH_TOKEN_TTL_SECONDS`
   - Alinear `DB_NAME` y `DB_USER` con variables de entorno (`${POSTGRES_DB}`, `${POSTGRES_USER}`) en lugar de valores fijos.

> **Nota sobre borradores conversacionales:** El estado de borradores de WhatsApp y la deduplicación de mensajes `wamid` son propios del canal conversacional (el panel web usa estado de formulario / `localStorage`). Por eso viven en tablas dedicadas del esquema `whatsapp_integration` gestionadas por n8n, sin ampliar el dominio de la API financiera. Ver [whatsapp-n8n-contract.md](./whatsapp-n8n-contract.md).

---

## 4. Fuera de alcance en backend v1

Quedan explícitamente postergados para etapas posteriores:

- **Operaciones avanzadas desde WhatsApp:** pago de tarjetas, creación/edición de cuentas, categorías, presupuestos, objetivos de ahorro, recurrencias o anulación de transacciones (en v1 el canal WhatsApp registra únicamente `expense`, `income` y `transfer`, incluyendo compras con tarjeta y cuotas).
- **Agentes autónomos con tool-calling abierto:** la integración v1 usa un flujo estructurado y verificable (extracción → validación → preguntas puntuales → confirmación explícita).
- **Mecanismos alternativos de autenticación (API keys / OAuth externo):** n8n se autentica con un usuario dedicado del hogar usando `POST /auth/login` y `POST /auth/refresh`.
- **Importaciones bancarias (CSV/Excel), sincronización automática de cotizaciones, Looker Studio y reportes analíticos avanzados.**
- **Notas de voz / imágenes / comprobantes por WhatsApp:** la v1 procesa mensajes de texto (y respuestas interactivas de botones/listas de WhatsApp Cloud API); audio e imágenes se incorporarán como preprocesadores hacia el mismo contrato de texto/extracción en una iteración posterior.

---

## 5. Checklist de cierre de backend v1

### Seguridad, autenticación y aislamiento por hogar
- [x] Todos los endpoints de negocio usan `preHandler: [app.authenticate]`.
- [x] `authenticateRequest` valida firma HS256, `iss`, `aud`, `tokenType: 'access'` y vigencia en `auth_sessions` + `users.is_active = TRUE` en cada request.
- [x] Todas las consultas y mutaciones filtran por `scope.householdId` (`getHouseholdScope(request)`).
- [x] Rate limiting configurado en `POST /auth/login` (5 intentos / 15 min) y `POST /auth/refresh` (10 intentos / 1 min).
- [x] Redacción de `Authorization` y `Cookie` en logs de Fastify (`app.ts`).
- [ ] Revisar si corresponde agregar rate limiting en rutas de integración / borradores al implementarlos.

### Consistencia financiera y concurrencia
- [x] Operaciones críticas ejecutan dentro de transacciones SQL (`withTransaction`) con bloqueo de cuentas (`lockAccounts`).
- [x] Snapshot histórico de `exchange_rate_to_base` y `amount_base` en transacciones y presupuestos.
- [x] Anulación lógica (`void`) con motivo obligatorio y protección de operaciones especializadas.
- [x] Incorporar `Idempotency-Key` en `POST /transactions` y verificación de unicidad por `household_id`.

### Migraciones y despliegue
- [x] 22 migraciones SQL ordenadas (`001` a `022`).
- [x] Completar variables de entorno en `api/compose.yml`.
- [x] Definir procedimiento reproducible de aplicación de migraciones (`scripts/apply-migrations.sh`) y backups periódicos de `finanzas_pgdata` (`scripts/backup-db.sh` + cron diario).
- [x] Configurar exposición HTTPS por Traefik (`https://finanzas.kebu.dev/api` con `StripPrefix=/api` y `REFRESH_COOKIE_PATH` configurable para el panel web en `https://finanzas.kebu.dev`; n8n continúa consumiendo internamente `http://finanzas-api:3000`).

### Calidad y documentación
- [x] Documentación de endpoints, payloads y códigos de error en [api-v1.md](./api-v1.md).
- [x] Contrato de integración WhatsApp Cloud API + n8n en [whatsapp-n8n-contract.md](./whatsapp-n8n-contract.md).
- [x] Ejecutar verificación final en entorno con Node 26 / Docker:
  ```bash
  cd finanzas/api
  npm run typecheck
  npm run build
  ```
- [x] Verificar `/health` y `/ready` tras el despliegue en contenedor.
