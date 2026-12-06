# Finanzas Familiares

API backend para gestionar las finanzas de un hogar, con soporte multiusuario, múltiples monedas y registro auditable de operaciones.

## Stack

- Node.js + TypeScript
- Fastify
- PostgreSQL
- pg (sin ORM)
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
- Creación, edición y activación/desactivación de cuentas.
- Saldos y datos de cuentas.
- Soporte para cuentas en distintas monedas.
- Validación de titular en el hogar y configuración de tarjetas de crédito.
- Auditoría de creación y actualización de cuentas.

### Categorías

- Categorías globales del sistema y categorías del hogar.
- Listado, detalle, creación y actualización.
- Validación de tipo ingreso/gasto, jerarquía y estado.

### Transacciones

- Registro, listado, detalle y actualización.
- Anulación lógica (`void`), sin eliminación física.
- Ingresos, gastos y transferencias.
- Validación de cuentas y categorías.
- Soporte de monedas y cotización histórica hacia moneda base.
- Snapshot de cotización e importe convertido a moneda base.
- Compras con tarjeta de crédito y cuotas.
- Auditoría y operaciones transaccionales.

### Tarjetas de crédito

- Listado y detalle de tarjetas.
- Estados de cuenta.
- Pagos de tarjeta.
- Adelantos y funcionalidades relacionadas implementadas en el módulo.

### Presupuestos

- CRUD de presupuestos.
- Presupuestos por categoría y período.
- Snapshot de moneda y conversión a moneda base.
- Ejecución basada en gastos, con agregación de categorías descendientes.

### Objetivos de ahorro

- CRUD de objetivos.
- Aportes asociados a transferencias reales.
- Anulación de aportes y de la transferencia asociada.
- Progreso basado en aportes vigentes.
- Estados de objetivo y validaciones de ciclo de vida.

### Transacciones recurrentes

- CRUD y filtros de recurrencias.
- Pausar y reactivar recurrencias.
- Frecuencias diaria, semanal, mensual y anual.
- Ejecución de recurrencias vencidas.
- Consulta del historial de ejecuciones recurrentes (éxitos, fallos y reintentos).
- Idempotencia por ocurrencia programada.
- Registro de ejecuciones exitosas y fallidas.
- Reintentos con backoff exponencial.
- Creación de transacciones reales, incluyendo compras con tarjeta cuando corresponda.
- Desactivación automática al superar la fecha de fin.

### Cotizaciones y tipos de cambio

- Listado de cotizaciones históricas.
- Filtros por moneda de origen y destino.
- Filtros por rango de fechas.
- Paginación de resultados.
- Registro, consulta de detalle y actualización de cotizaciones históricas.
- Validación de pares de monedas y valores.
- Prevención de registros duplicados.
- Auditoría de creación y actualización de cotizaciones.
- Consulta de cotizaciones para conversión a moneda base, incluyendo tasas inversas.

### Dashboard financiero

- Resumen financiero consolidado del hogar (`GET /dashboard/summary`).
- Flujo de caja del período: ingresos, gastos y balance en moneda base, utilizando los importes convertidos registrados históricamente en cada transacción (`amount_base`).
- Período configurable mediante `from`/`to`, o mes calendario actual según la zona horaria del hogar.
- Patrimonio neto: activos, pasivos, total y estado de conversión a moneda base.
- Saldos actuales de cuentas activas, con conversión a moneda base cuando existe una cotización disponible.
- Deuda actual de tarjetas de crédito, diferenciada por moneda y con conversión a moneda base cuando existe una cotización disponible.
- Identificación del estado de conversión de los importes, incluyendo aquellos que no pueden convertirse por falta de cotización.
- Próximos vencimientos de estados de cuenta pendientes o parcialmente pagados, dentro de los siguientes 30 días.

### Infraestructura y calidad

- Migraciones SQL versionadas.
- Health check y readiness check.
- Validación de schemas en rutas.
- Manejo centralizado de errores.
- Typecheck y build de TypeScript.

---

## Roadmap pendiente

### Prioridad alta

- [ ] Importación automática de cotizaciones desde fuentes externas.

### Prioridad media

- [ ] Reportes y estadísticas por período, categoría, cuenta y evolución temporal.
- [ ] Importación de movimientos desde CSV/Excel y extractos.
- [ ] Detección de posibles duplicados y flujo de revisión de importaciones.
- [ ] API de configuración del hogar y administración de miembros/roles, según necesidades de la aplicación.
- [ ] Optimización del Dashboard para volúmenes crecientes de datos: límites de consulta, timeouts, control de concurrencia y monitoreo de rendimiento.

### Integraciones

- [ ] Integración con WhatsApp/n8n para registrar movimientos.
- [ ] Notificaciones y automatizaciones.

### Antes de considerar el backend v1 listo

- [ ] Revisión integral de seguridad, autorización y aislamiento por hogar.
- [ ] Revisión de consistencia financiera y concurrencia.
- [ ] Revisión de todas las migraciones y despliegue.
- [ ] Verificación final de `npm run typecheck` y `npm run build`.
- [ ] Documentación completa de endpoints, payloads y errores.
- [ ] Preparación de versión y despliegue.

---

## Desarrollo local

Desde la carpeta `api`:

```bash
npm install
npm run dev
```
