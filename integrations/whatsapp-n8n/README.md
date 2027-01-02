# Integración WhatsApp Cloud API + n8n — Guía de puesta en marcha

Esta carpeta contiene los artefactos listos para desplegar el flujo conversacional v1 (extracción determinista, validación contra la API, preguntas pendientes y confirmación explícita) en la instancia local de `n8n-traefik/`.

## Contenido

- [schema.sql](./schema.sql): crea/actualiza de forma idempotente el esquema `whatsapp_integration` con las tablas `processed_messages` y `transaction_drafts` (incluye columnas `draft_mode`, `target_transaction_id`, `original_snapshot` para edición) en PostgreSQL.
- [workflow.json](./workflow.json): workflow importable en n8n con verificación de webhook de Meta, deduplicación por `wamid`, caché de sesión JWT + cookie `finanzas_refresh`, máquina de estados de borrador (creación y edición de últimos 5 movimientos), listas/botones interactivos y confirmación idempotente contra `POST /transactions` o `PATCH /transactions/:id`.

---

## 1. Aplicar migración `022` de la API y esquema de n8n

Desde el VPS donde corre `finanzas-postgres`:

```bash
# 1) Migración 022 en la API (Idempotency-Key para POST /transactions)
docker exec -i finanzas-postgres psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" < finanzas/migrations/022_transaction_idempotency.sql

# 2) Esquema aislado para borradores y deduplicación de n8n
docker exec -i finanzas-postgres psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" < finanzas/integrations/whatsapp-n8n/schema.sql
```

## 2. Reconstruir y levantar `finanzas-api`

Verificá que `finanzas/.env` tenga configuradas todas las variables de `.env.example` (`POSTGRES_*`, `JWT_ACCESS_SECRET`, `REFRESH_TOKEN_PEPPER`, `ACCESS_TOKEN_TTL_SECONDS`, `REFRESH_TOKEN_TTL_SECONDS`) y levantá la API:

```bash
cd finanzas/api
docker compose --env-file ../.env up -d --build
```

Validá que responda desde la red interna `n8n-traefik_default`:

```bash
docker exec n8n wget -qO- http://finanzas-api:3000/ready
```

## 3. Variables de entorno necesarias en `n8n`

Agregá estas variables al servicio `n8n` en `n8n-traefik/docker-compose.yml` (o mediante `.env` de `n8n-traefik/`):

```env
FINANZAS_API_BASE_URL=http://finanzas-api:3000
FINANZAS_API_EMAIL=bot-whatsapp@tu-hogar.com
FINANZAS_API_PASSWORD=tu-password-seguro
FINANZAS_HOUSEHOLD_ID=uuid-opcional-si-hay-mas-de-un-hogar

WHATSAPP_VERIFY_TOKEN=token-secreto-para-webhook-meta
WHATSAPP_ACCESS_TOKEN=token-permanente-whatsapp-cloud-api
WHATSAPP_PHONE_NUMBER_ID=id-del-numero-en-meta
WHATSAPP_ALLOWED_PHONES=59899123456,59899654321
# Opcional: mapeo teléfono -> titular (holderName) para desambiguar cuentas con mismo nombre
WHATSAPP_PHONE_HOLDERS=59899123456:Kebu,59899654321:Vicky
# Opcional: fallback híbrido y procesamiento de audios (notas de voz) con Gemini API
GEMINI_API_KEY=AIza...
GEMINI_MODEL=gemini-3.5-flash-lite
```

> **Nota:** Creá un usuario dedicado en `finanzas` (o usá un miembro del hogar) con contraseña configurada vía:
> `docker exec -it finanzas-api node dist/scripts/setup-initial-password.js`

## 4. Importar el workflow en n8n

1. Abrí n8n → **Workflows** → **Import from File** → seleccioná `finanzas/integrations/whatsapp-n8n/workflow.json`.
2. Creá una credencial de **Postgres** apuntando a `host: finanzas-postgres`, `port: 5432`, `database`, `user`, `password` y asignala a todos los nodos Postgres del workflow.
3. Activá el workflow.
4. En **Meta for Developers → WhatsApp → Configuration → Webhook**, configurá:
   - **Callback URL:** `https://<SUBDOMAIN>.<DOMAIN_NAME>/webhook/finanzas-whatsapp`
   - **Verify Token:** el mismo valor de `WHATSAPP_VERIFY_TOKEN`
   - Suscribite al campo `messages`.

## 5. Prueba rápida (sin esperar a Meta)

Podés verificar la validación del webhook:

```bash
curl "https://<SUBDOMAIN>.<DOMAIN_NAME>/webhook/finanzas-whatsapp?hub.mode=subscribe&hub.verify_token=<WHATSAPP_VERIFY_TOKEN>&hub.challenge=ok123"
```

Debe responder `ok123` con HTTP `200`.

## Comandos y ejemplos soportados en v1

- **Lenguaje natural:**
  - `"Gasté 350 pesos en combustible con Itaú"`
  - `"gasto 50 dinero almacen grasa"` *(sinónimos de categorías como almacén/super → Alimentación, antel/ute → Servicios, aguinaldo/sueldo → Salario)*
  - `"Gasté 350"` *(pregunta cuenta y luego categoría con desplegables interactivos paginados)*
  - `"Cobré 25.000 de sueldo en BROU"`
  - `"Transferí 2000 de Prex a BROU"` o `"transferi 300 brou a bbva"` *(con o sin `"de"`; asume titular del teléfono por defecto salvo que se indique otro, ej. `"BROU Vicky"`)*
  - `"Compré 1200 en 3 cuotas con Visa"`
  - Si la moneda de la cuenta no tiene cotización cargada en `/exchange-rates`, el bot solicita el tipo de cambio antes de reintentar la confirmación.
- **Flujo guiado explícito:**
  - `registrar` / `registra`, `nuevo gasto`, `nuevo ingreso`, `transferencia`
- **Edición de movimientos guardados (últimos 5 editables):**
  - `editar` / `editar movimiento` / `editar ultimo` / `editar ultimos` / `corregir` *(fuera de un borrador de creación activo)*
  - Muestra lista interactiva con los últimos 5 movimientos editables (excluye anulados y pagos de tarjeta); también acepta responder `1`..`5`.
  - Permite editar campo por campo con resumen `Antes → Después`, botón **Corregir** y confirmación vía `PATCH /transactions/:id`.
  - En compras con tarjeta de crédito solo habilita `Categoría`, `Descripción` y `Notas` (monto/cuenta/cuotas requieren anular en la web).
- **Control del borrador en curso:**
  - `confirmar` / `sí` (o botón **Confirmar**)
  - `corregir` (o botón **Corregir**): abre lista interactiva `CORR_FIELD:*` para corregir cualquier campo antes de confirmar (tanto en creación como en edición).
  - `cancelar` (o botón **Cancelar**)
  - Corregir un campo en texto sin cancelar (en borrador de creación): `era 600`, `era Prex`, `cambiar categoría`, `cambiar categoría a transporte`, `cambiar cuenta a BBVA`, `cambiar destino a BROU`, `cambiar detalle a ...`, `cambiar cuotas a 3`
- **Desambiguación y formato de listas:**
  - Las listas de cuentas muestran formato compacto `Cuenta - Titular` (máx. 24 chars, sin descripción).
  - En transferencias se excluyen tarjetas de crédito y se soporta `transferir/pasar/mover/enviar/mandar`, `"mi <cuenta>"`, `"de <titular>"` y alias (`mp` → Mercado Pago, `efectivo/cash/plata` → Dinero, `fondo` → Fondo Inversión), con desempate automático por moneda base (`UYU`) si no se indica moneda extranjera.
- **Consultas rápidas (solo lectura, sin alterar borradores):**
  - `resumen` (flujo de caja del mes, patrimonio neto y próximos vencimientos)
  - `saldo` / `saldo <cuenta>` / `saldo vicky` / `saldo todas`
  - `ultimos` / `ultimos 10`
  - `ayuda`

> **Actualización de esquema existente (VPS):** al volver a ejecutar `schema.sql`, se agregan de forma idempotente `draft_mode`, `target_transaction_id`, `original_snapshot` y el constraint `CHECK (draft_mode IN ('create', 'edit'))` mediante `ALTER TABLE ... ADD COLUMN IF NOT EXISTS`.
