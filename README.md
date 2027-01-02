<p align="center">
  <img src="./docs/brand/logo-horizontal.jpeg" alt="Finanzas Familiares — Nuestro hogar, nuestro patrimonio." width="560" />
</p>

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
- Configuración pública (`GET /auth/config`) y registro guiado de usuario + hogar (`POST /auth/register`, con seed automático de las 14 categorías base). Deshabilitado por defecto mediante `ALLOW_PUBLIC_REGISTRATION=false`; cambiar a `ALLOW_PUBLIC_REGISTRATION=true` al abrir el registro público.
- Invitaciones al hogar por enlace compartible y código QR (`GET/POST/DELETE /household/invitations` y rutas públicas `GET /invitations/:token`, `POST /invitations/:token/accept`, activas incluso con registro público cerrado).
- Refresh, cierre de sesión y edición de nombre a mostrar (`PATCH /auth/me`).
- Cambio de contraseña (`POST /auth/change-password`) con revocación de otras sesiones activas.
- Endpoint de usuario autenticado.
- Consulta y configuración del hogar, miembros y umbrales de alertas (`GET/PATCH /household`).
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

### Categorías y etiquetas

- Categorías globales y del hogar.
- Listado, detalle, creación y actualización.
- Validación de tipo ingreso/gasto, jerarquía y estado.
- Etiquetas libres por hogar (`GET/POST/PATCH/DELETE /tags`) con colores configurables, conteo de uso y asignación múltiple a transacciones.

### Transacciones

- Registro, listado, detalle y actualización.
- Búsqueda libre de texto (`search`) sobre descripción, notas, categoría, cuentas y etiquetas, y filtrado por etiqueta (`tagId`).
- Anulación lógica (`void`).
- Ingresos, gastos y transferencias.
- Validación de cuentas y categorías.
- Soporte de monedas y cotización histórica hacia moneda base.
- Snapshot de cotización e importe convertido a moneda base.
- Compras con tarjeta de crédito y cuotas (edición de categoría/descripción/notas/etiquetas, edición financiera de monto, fecha, tipo de cambio y cuotas recalculando cuotas y resúmenes atómicamente si no tienen pagos imputados, y anulación segura `void` cuando los resúmenes afectados no tienen pagos aplicados).
- Protección contra cambios financieros/estructurales en transferencias vinculadas a aportes de objetivos de ahorro.
- Idempotencia en creación de transacciones (`Idempotency-Key` por hogar).
- Auditoría y operaciones transaccionales.

### Tarjetas de crédito

- Listado y detalle.
- Estados de cuenta.
- Pagos de tarjeta **desde cuentas bancarias de débito del mismo banco y titular (incluyendo pagos multimoneda `UYU ↔ USD` con cotización editable)**, **ingresos/créditos en tarjeta aplicados automáticamente al resumen del cierre correspondiente (con arrastre de sobregiro a meses posteriores)**, adelantos y funcionalidades relacionadas.
- Proyección mensual de cuotas futuras (`GET /credit-cards/installments-projection`, 3 a 12 meses) con desglose por tarjeta.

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
- Registro, consulta, actualización y eliminación (`DELETE /exchange-rates/:exchangeRateId` con auditoría).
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
- Evolución histórica (`GET /dashboard/trends`): flujo de caja mensual, tasa de ahorro, historial de patrimonio neto (3 a 12 meses) y comparativa de gastos por categoría mes actual vs anterior.
- Disponible real (`GET /dashboard/available-balance`): saldo líquido en moneda base descontando estados de cuenta de tarjetas por pagar y gastos recurrentes restantes del mes.
- Alertas proactivas (`GET /dashboard/alerts`): detección de vencimientos próximos/vencidos de tarjetas y presupuestos por encima de los umbrales configurados, integradas con notificaciones diarias por WhatsApp vía n8n (`integrations/n8n-crons/alerts-cron.json`).

### Infraestructura y calidad

- Migraciones SQL versionadas (`scripts/apply-migrations.sh`, 27/27 aplicadas).
- Scripts operativos de backup/restauración (`scripts/backup-db.sh`, `scripts/restore-db.sh`) y limpieza transaccional de movimientos de prueba con backup previo (`scripts/reset-transactions.sh`).
- Health check y readiness check.
- Validación de schemas en rutas.
- Manejo centralizado de errores.
- Typecheck y build de TypeScript.
- Exposición HTTPS mediante Traefik en `https://finanzas.kebu.dev/api` (con `StripPrefix=/api` y cookie de refresh configurable vía `REFRESH_COOKIE_PATH`, default `/`), manteniendo acceso interno `http://finanzas-api:3000` para n8n.

### Aplicación web (Fase 1 + Fase 2)

PWA mobile-first en `web/` (React 19, Vite, TypeScript, Tailwind CSS, Flowbite, `lucide-react`), servida con Nginx y Traefik en `https://finanzas.kebu.dev`:

- Inicio de sesión con renovación automática de sesión por cookie `HttpOnly` (`SameSite=Strict`, `Secure`, `Path=/`), **onboarding guiado de 4 pasos** (`/registro`, visible cuando `ALLOW_PUBLIC_REGISTRATION=true`) e ingreso mediante **invitaciones por enlace o QR** (`/unirse/:token`).
- Acciones por **gesto swipe** en mobile en los 7 listados principales (movimientos, presupuestos, objetivos, recurrentes, categorías, cotizaciones y tarjetas), manteniendo *tap para editar* y botones inline en desktop.
- Navegación sincronizada con la URL (`/`, `/historicos`, `/movimientos`, `/cuentas`, `/liquidez`, `/mas/*`) que conserva la pantalla al recargar, **barra inferior personalizable de 2 a 5 accesos** (`Inicio` y `Más` fijos + hasta 3 espacios configurables con opción `Vacío` e intercambio automático), **FAB contextual animado** (abre el alta de la sección activa en Cuentas, Presupuestos, Objetivos, Recurrentes, Categorías y Cotizaciones) y pull-to-refresh nativo en Android/iOS Safari + gesto propio en iOS PWA instalada (`standalone`).
- Dashboard mensual en **Inicio** con banner de alertas, patrimonio neto, flujo de caja, ejecución de presupuestos, próximos vencimientos de tarjetas, **gráfica donut de gastos por categoría**, **comparativa ingresos vs gastos y composición de patrimonio**, y vista previa de objetivos activos.
- Pantalla dedicada **Históricos** (`/historicos`) con evolución histórica (`6 meses` / `1 año`): ingresos/gastos/ahorro, patrimonio neto y comparativa de gastos por categoría mes actual vs anterior.
- Pantalla dedicada **Liquidez** (`/liquidez`, alias `/mas/disponible`) con el **Disponible real** y simulador interactivo siempre visible (card hero con barra visual de proporción, desglose con selector `Este mes` / `Todas` para tarjetas y chips rápidos `+1.000`, `+5.000`, `+10.000`).
- Movimientos: alta/edición/anulación (`void`), **listas agrupadas por fecha** (sin repetir fecha en cada fila), **presets rápidos de fecha** (`Todas`, `Hasta hoy` — filtro inicial por defecto para ocultar cuotas futuras —, `7 días`, `Este mes`, `Mes ant.`), chips removibles de filtros avanzados, **búsqueda libre en tiempo real**, **etiquetas libres** (asignación, alta rápida y filtro por etiqueta), filtros por tipo/cuenta/categoría/fechas, edición de metadata y anulación segura en compras con tarjeta, **campo de cuotas solo numérico** y paginación progresiva.
- Cuentas: grilla compacta de 2 columnas en mobile con ordenamiento inteligente (compartidas primero → tipo → moneda → patrimonio), toque directo para editar (incluyendo titular y activar/desactivar) y configuración de tarjetas de crédito.
- Hub **Más** (muestra dinámicamente las secciones que no están fijadas en la barra inferior) con tarjetas de crédito (estados, cuotas, **proyección gráfica de cuotas futuras a `6 meses` / `1 año` con desglose por tarjeta**, pagos/anticipos y edición directa de límite/cierre/vencimiento), presupuestos (**edición por tap** con estado activo/inactivo en el modal y progreso), objetivos de ahorro (CRUD, aportes y anulación), transacciones recurrentes (**edición por tap** con estado activo/pausado en el modal, ejecución manual y drawer de historial expandible con filtro por recurrencia), categorías (edición con estado activo/inactivo en modal, borrables si no tienen uso) y **etiquetas**, cotizaciones históricas (**agrupadas por fecha, filtros por moneda/fecha, paginador de 10 registros, filas editables al tocar y eliminación con confirmación inline**), **Notificaciones** (`/mas/notificaciones`: umbrales de alertas de tarjetas y presupuestos y toggle de WhatsApp), **Hogar** (`/mas/hogar`: miembros y configuración base del hogar — nombre, moneda base y zona horaria), **Apariencia** (`/mas/apariencia`: selector de tema y personalización de los 2 a 5 accesos de la barra inferior), **Usuario** (`/mas/usuario`: edición de nombre a mostrar, cambio de contraseña y cierre de sesión) y auditoría (**paginador de 10 registros con `offset`/`total`, retrocompatible con cursor, agrupada por fecha y con filtros `createdFrom`/`createdTo`**).
- Barra superior limpia con el **nombre de usuario (`displayName`)** a la derecha (correo en tooltip) y **modo privacidad** (oculta montos y ejes de gráficas con un toque); **selector manual de tema** (`Claro` / `Oscuro` / `Sistema`) en `Más → Apariencia` sin parpadeo inicial (anti-FOUC).
- Instalable como **PWA** (Android Chrome, iOS Safari y Desktop) con Service Worker (`vite-plugin-pwa`, política `NetworkOnly` para `/api/*`), íconos PNG + maskable y prompt de instalación discreto en la barra superior.

## Identidad visual

Los archivos originales de marca viven en [`docs/brand/`](./docs/brand/):

- [`brand-identity-sheet.jpeg`](./docs/brand/brand-identity-sheet.jpeg): hoja de identidad visual completa.
- [`logo-horizontal.jpeg`](./docs/brand/logo-horizontal.jpeg): logotipo horizontal con eslogan (*Nuestro hogar, nuestro patrimonio.*).
- [`app-icon.jpeg`](./docs/brand/app-icon.jpeg): ícono de aplicación (fondo navy `#102a41`, usado en PWA, Apple Touch Icon y modo oscuro).
- [`symbol-light.jpeg`](./docs/brand/symbol-light.jpeg): símbolo en fondo claro (usado en la barra superior en modo claro).
- [`favicon-source.jpeg`](./docs/brand/favicon-source.jpeg): base para favicons `16×16` y `32×32`.

Los activos optimizados para navegador, PWA y previews Open Graph (`favicon-*.png`, `pwa-*.png`, `apple-touch-icon-180x180.png`, `brand-*.png`, `og-image.jpg`) se sirven desde `web/public/`.

## Desarrollo local

Desde la carpeta `api`:

```bash
npm install
npm run dev
```

Para el panel web (carpeta `web`):

```bash
npm install
npm run dev
```

Despliegue en contenedor:

```bash
cd web && docker compose up -d --build
```

## Documentación y planificación

- [Planificación general (ROADMAP)](./ROADMAP.md)
- [Alcance y checklist de cierre del backend v1](./docs/backend-v1-scope.md)
- [Referencia de API v1 (endpoints, payloads y errores)](./docs/api-v1.md)
- [Contrato de integración WhatsApp Cloud API + n8n](./docs/whatsapp-n8n-contract.md)
- [Guía de puesta en marcha de WhatsApp + n8n](./integrations/whatsapp-n8n/README.md)
- [Workflows cron en n8n (cotizaciones, recurrentes y alertas)](./integrations/n8n-crons/README.md)
