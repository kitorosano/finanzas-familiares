# Finanzas Familiares

API backend para gestionar las finanzas de un hogar, con soporte multiusuario, múltiples monedas y registro auditable de operaciones.

El proyecto busca centralizar la información financiera del hogar en una única fuente de datos, permitiendo registrar y consultar movimientos desde distintos canales.

## Stack tecnológico

- Node.js + TypeScript
- Fastify
- PostgreSQL
- `pg` (sin ORM)
- Docker / Docker Compose

## Funcionalidades implementadas

### Autenticación y acceso

- Login y gestión de sesiones.
- Refresh y cierre de sesión.
- Endpoint de usuario autenticado.
- Autorización y aislamiento por hogar.
- Contexto de hogar y usuario para las operaciones.
- Auditoría de acciones financieras y administrativas.

### Cuentas

- Listado y detalle de cuentas.
- Creación, edición y activación/desactivación.
- Saldos y datos de cuentas.
- Soporte para distintas monedas.
- Validación de titular y configuración de tarjetas de crédito.
- Auditoría de creación y actualización.

### Categorías

- Categorías globales y del hogar.
- Listado, detalle, creación y actualización.
- Validación de tipo ingreso/gasto, jerarquía y estado.

### Transacciones

- Registro, listado, detalle y actualización.
- Anulación lógica (`void`).
- Ingresos, gastos y transferencias.
- Validación de cuentas y categorías.
- Soporte de monedas y cotización histórica hacia moneda base.
- Snapshot de cotización e importe convertido a moneda base.
- Compras con tarjeta de crédito y cuotas.
- Idempotencia en creación de transacciones (`Idempotency-Key` por hogar).
- Auditoría y operaciones transaccionales.

### Tarjetas de crédito

- Listado y detalle.
- Estados de cuenta.
- Pagos de tarjeta.
- Adelantos y funcionalidades relacionadas.

### Presupuestos

- CRUD de presupuestos.
- Presupuestos por categoría y período.
- Snapshot de moneda y conversión a moneda base.
- Agregación de gastos de categorías descendientes.

### Objetivos de ahorro

- CRUD de objetivos.
- Aportes asociados a transferencias reales.
- Anulación de aportes y transferencias asociadas.
- Progreso basado en aportes vigentes.
- Estados y validaciones de ciclo de vida.

### Transacciones recurrentes

- CRUD y filtros.
- Pausar y reactivar recurrencias.
- Frecuencias diaria, semanal, mensual y anual.
- Ejecución de recurrencias vencidas.
- Historial de ejecuciones, fallos y reintentos.
- Idempotencia por ocurrencia programada.
- Reintentos con backoff exponencial.
- Creación de transacciones reales.
- Desactivación automática al superar la fecha de fin.

### Cotizaciones y tipos de cambio

- Listado de cotizaciones históricas.
- Filtros por monedas y fechas.
- Paginación.
- Registro, consulta y actualización.
- Validación de pares y valores.
- Prevención de duplicados.
- Auditoría.
- Tasas inversas para conversión.

### Dashboard financiero

- Resumen consolidado del hogar (`GET /dashboard/summary`).
- Flujo de caja del período utilizando importes históricos (`amount_base`).
- Período configurable mediante `from`/`to` o mes calendario actual según zona horaria del hogar.
- Patrimonio neto: activos, pasivos y estado de conversión.
- Saldos de cuentas activas y conversión a moneda base.
- Deuda de tarjetas diferenciada por moneda.
- Identificación de importes que no pueden convertirse por falta de cotización.
- Próximos vencimientos de estados de cuenta pendientes o parcialmente pagados, dentro de los siguientes 30 días.

### Infraestructura y calidad

- Migraciones SQL versionadas.
- Health check y readiness check.
- Validación de schemas en rutas.
- Manejo centralizado de errores.
- Typecheck y build de TypeScript.

## Desarrollo local

Desde la carpeta `api`:

```bash
npm install
npm run dev
```

## Documentación y planificación

- [Planificación general (ROADMAP)](./ROADMAP.md)
- [Alcance y checklist de cierre del backend v1](./docs/backend-v1-scope.md)
- [Referencia de API v1 (endpoints, payloads y errores)](./docs/api-v1.md)
- [Contrato de integración WhatsApp Cloud API + n8n](./docs/whatsapp-n8n-contract.md)
- [Guía de puesta en marcha de WhatsApp + n8n](./integrations/whatsapp-n8n/README.md)
- [Workflows cron en n8n (cotizaciones y recurrentes)](./integrations/n8n-crons/README.md)
