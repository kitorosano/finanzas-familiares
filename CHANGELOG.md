# Changelog

Todos los cambios relevantes de **Finanzas Familiares** se documentan en este archivo.
El formato sigue [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y el proyecto adhiere a [Semantic Versioning](https://semver.org/lang/es/).

## [2.0.0] - 2026-12-27

Primera versión mayor que consolida la plataforma completa en producción: **API REST v1** (25 migraciones), **integración WhatsApp + Gemini + n8n**, **Panel Web/PWA instalable** con identidad visual propia, **reportes históricos, alertas proactivas y operación automatizada**.

### Agregado

- **Panel Web / PWA (`https://finanzas.kebu.dev`):**
  - App instalable (iOS/Android/desktop) con Service Worker, íconos y branding propio, soporte claro/oscuro/sistema y *pull-to-refresh* nativo en iOS standalone.
  - **Inicio:** patrimonio neto con botón de modo privacidad (`Eye`/`EyeOff`), flujo mensual, ejecución de presupuestos, vencimientos próximos, gastos por categoría, flujo y composición y resumen de objetivos.
  - **Históricos (`/historicos`):** evolución de ingresos vs gastos vs ahorro (6 o 12 meses), patrimonio neto en el tiempo y comparativa mes contra mes por categoría.
  - **Liquidez (`/liquidez`, alias `/mas/disponible`):** cálculo de disponible real en 3 cards (Hero con barra de proporción, Desglose con selector `Este mes | Todas` y Simulador siempre visible con chips rápidos).
  - **Movimientos (`/movimientos`):** búsqueda de texto, etiquetas (`tags`) libres con filtro por clic, agrupación por fecha, presets rápidos y chips de filtros activos.
  - **Cuentas y Tarjetas (`/cuentas`, `/mas/tarjetas`):** grilla de 2 columnas con orden configurable, saldo inicial y fecha editables siempre, cierre/vencimiento editable y proyección de cuotas futuras.
  - **Presupuestos, Objetivos, Recurrentes, Categorías y Cotizaciones:** edición por toque directo con toggles dentro de los modales, historial de ejecuciones expandible con filtro por recurrencia, eliminación de cotizaciones con confirmación y paginador de 10 registros en **Cotizaciones** y **Auditoría**.
  - **Personalización y configuración:** barra inferior configurable de **2 a 5 accesos** (`Apariencia`), pantallas desacopladas para **Notificaciones** (`/mas/notificaciones`), **Usuario** (`/mas/usuario` con edición de nombre a mostrar, cambio de contraseña y cerrar sesión) y **Hogar** (`/mas/hogar`).
  - **FAB contextual animado** según la sección activa.
  - Header limpio con el correo del usuario logueado a la derecha.
- **API REST (`finanzas-api`):**
  - Endpoints de tendencias históricas (`/dashboard/trends`), alertas (`/dashboard/alerts`), disponible real (`/dashboard/available-balance`), proyección de cuotas (`/credit-cards/installments-projection`), etiquetas (`/tags`), edición de perfil (`PATCH /auth/me`), cambio de contraseña (`POST /auth/change-password`), borrado de cotizaciones (`DELETE /exchange-rates/:exchangeRateId`) y edición de saldo inicial (`PATCH /accounts/:accountId`).
  - Filtros por fecha y paginación `offset`/`total` en `GET /audit` (manteniendo compatibilidad con `cursor`).
  - Categorías iniciales convertidas a propiedad editable del hogar (`025_household_owned_categories.sql`).
  - Alertas de tarjetas y presupuestos configurables por hogar (`023_household_alert_settings.sql`).
- **WhatsApp + n8n + Gemini:**
  - Consultas rápidas por WhatsApp (saldo, resumen, últimos movimientos) y edición de campos del borrador antes de confirmar.
  - Fallback híbrido con LLM (Gemini) para frases libres y transcripción/interpretación de audios.
  - Automatizaciones cron en n8n para cotizaciones, ejecución de recurrentes y alertas proactivas.
- **Operación:**
  - Scripts `backup-db.sh` (cron diario), `restore-db.sh`, `apply-migrations.sh` y `reset-transactions.sh` (reset general operativo con backup previo automático y restauración de las 14 categorías por defecto).

### Próximas versiones (Backlog)

- Acciones por gesto *swipe* en listados (presionar para editar, arrastrar para otras acciones).
- Flujo completo de enrolamiento (onboarding) de usuario y hogar.
- Invitación de usuarios a un hogar vía enlace o código QR.

## [1.0.0]

Versión inicial del backend base (`finanzas-api`) con esquema Postgres, autenticación, cuentas, categorías, transacciones, tarjetas, presupuestos, objetivos, recurrentes, cotizaciones, auditoría y flujo inicial de WhatsApp.
