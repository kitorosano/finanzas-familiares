# Changelog

Todos los cambios relevantes de **Finanzas Familiares** se documentan en este archivo.
El formato sigue [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y el proyecto adhiere a [Semantic Versioning](https://semver.org/lang/es/).

## [2.6.3] - 2027-01-02

### Corregido

- **Web (`StatementsDrawer`):** eliminado el subtexto duplicado `"pendiente"` en el listado mensual de estados de cuenta y reorganizada la fila por estado (`Pagado` muestra el total en verde, `Parcial` muestra pendiente + `de Total` y `Pagado X`, `Pendiente` muestra el saldo sin texto repetido).

## [2.6.2] - 2027-01-02

### Cambiado

- **Web (`TransactionModal` / `transactionForm`):** ocultado el campo **`Monto destino`** al crear o editar transferencias entre cuentas de la misma moneda, igualando automáticamente `transferAmount` al monto ingresado.
- **Roadmap:** agregado **Comisiones en transferencias** al backlog de **Etapa 11**.

## [2.6.1] - 2027-01-02

### Agregado

- **Web (`CreditCardsSection` / `PayCreditCardModal`):** acción **`Pagar cierre`** en el swipe derecho de tarjetas (a la derecha de **`Resúmenes`**) y botón **`Pagar cierre actual`** en desktop (`md:`), precargando el importe del cierre impago más próximo con subtítulo de vencimiento.

### Corregido

- **Web (`StatementsDrawer`):** tras registrar un pago desde el detalle del estado de cuenta, ahora recarga automáticamente el detalle y el listado (actualizando estado, saldo y **Pagos y créditos**) y muestra confirmación visual de pago registrado.

## [2.6.0] - 2027-01-02

Versión menor que habilita **pagos de tarjeta multimoneda desde cuentas de débito del mismo banco y titular** (migración `030`) y corrige el bloqueo de scroll en iOS al cerrar modales apilados.

### Agregado

- **Base de datos (migración `030`):** actualizadas `pay_credit_card` (9 parámetros con `p_source_amount` y `p_source_exchange_rate_to_base`), `validate_credit_card_statement_payment`, `apply_credit_card_advances_to_statement` y la vista `credit_card_account_positions` para aceptar pagos multimoneda exigiendo cuenta origen `bank` del mismo banco (`institution`) y titular (`holder_user_id`), imputando siempre en la moneda de la tarjeta.
- **API (`POST /credit-cards/:cardAccountId/payments`):** validación estricta de cuenta bancaria del mismo banco/titular, búsqueda automática de cotización cuando ambas cuentas son de la misma moneda extranjera, y soporte de `sourceAmount` / `sourceExchangeRateToBase` en pagos cruzados (`UYU ↔ USD`). Documentado en `docs/api-v1.md`.
- **Web (`PayCreditCardModal`):** filtro estricto por banco (`bank`), misma institución y titular (en cualquier moneda). Oculta cotización cuando es misma moneda; en moneda cruzada muestra cotización editable precargada, preview exacto del monto a debitar y opción **`Editar débito`**.

### Corregido

- **iOS scroll lock (`DrawerModal`):** contador de modales abiertos a nivel de módulo (`openDrawerCount`), `onClose` en `useRef` (evita reiniciar el lock al re-renderizar), bloqueo/restauración coordinada en `body` + `html` y `overscroll-y-contain` con `-webkit-overflow-scrolling: touch`.

## [2.5.0] - 2027-01-02

Versión menor que integra los **ingresos/créditos en tarjetas de crédito** al motor de resúmenes y adelantos (migración `029`), con arrastre automático de sobregiros a meses posteriores.

### Agregado

- **Base de datos (migración `029`):**
  - Helper `public.compute_credit_card_cycle_due_date` (mismo cálculo de ciclo/zona horaria que migración `015`).
  - Función `public.sync_credit_card_income_credit(p_transaction_id)` que imputa todo `income` confirmado (`posted`) en una tarjeta al resumen del cierre correspondiente a su fecha (`due_date >= cycle_due_date`), aislado por `account_id` y `currency_code`, y arrastra el excedente (sobregiro) a los meses posteriores.
  - Actualización de `validate_credit_card_statement_payment`, `protect_allocated_card_payment`, `apply_credit_card_advances_to_statement` y la vista `credit_card_account_positions` para incluir ingresos en tarjeta dentro de créditos y `unapplied_advances`.
  - **Backfill** automático de todos los ingresos confirmados ya existentes en cuentas de tarjeta de crédito.
- **API (`transactions` / `credit-cards`):**
  - Sincronización automática al crear, editar o anular (`void`) ingresos sobre cuentas de tarjeta de crédito (liberando y re-aplicando otros saldos a favor cuando corresponde).
  - `GET /credit-cards/:cardAccountId/statements/:statementId` expone `transactionType` (`transfer` \| `income`) en `payments` y usa `COALESCE(transfer_amount, amount)` como `transferAmount`.
- **Web (`StatementsDrawer`):** sección renombrada a **Pagos y créditos**, mostrando los ingresos imputados con su descripción y el badge **`Crédito`**.
- **Documentación:** actualizados `docs/api-v1.md`, `README.md` y `ROADMAP.md` (`29/29` migraciones).

## [2.4.1] - 2027-01-02

### Corregido

- **API (`PATCH /transactions/:transactionId` y `POST /transactions/:transactionId/void`):** habilitada la edición (incluyendo tipo de cambio `exchangeRateToBase`, monto, fecha, categoría y notas) y anulación (`void`) de movimientos de tipo **ingreso** (`income`) registrados en cuentas de tarjeta de crédito sin compras/pagos asociados.

### Cambiado

- **Web (`StatementsDrawer`):** en el detalle de estados de cuenta por mes, cada cuota ahora muestra la fecha de compra (`purchaseOccurredAt`) en lugar de la categoría.

## [2.4.0] - 2027-01-02

Versión menor que completa la **Etapa 10** del roadmap: edición financiera atómica de compras con tarjeta de crédito en PostgreSQL (migración `028`), API, Web y WhatsApp.

### Agregado

- **Base de datos (migración `028`):** función `public.update_credit_card_purchase_auto` para recálculo atómico de cuotas y resúmenes con bloqueo determinista (`FOR UPDATE`) sobre resúmenes viejos y destino, protección `409 CREDIT_CARD_PURCHASE_HAS_STATEMENT_PAYMENTS` ante pagos imputados, actualización *in-place* de `credit_card_purchases` (preservando `transaction_idempotency_keys`) y limpieza automática de resúmenes vacíos.
- **API (`PATCH /transactions/:transactionId`):** soporte de `installmentsCount` (`1..240`), edición de `amount`, `occurredAt` y `exchangeRateToBase` en compras con tarjeta, auditoría antes/después y bypass solo-metadata para compras en resúmenes ya pagados. Documentado en `docs/api-v1.md`.
- **Web (`TransactionModal`):** habilitación de monto, fecha, tipo de cambio y cuotas (solo dígitos `1..240`) al editar compras con tarjeta, enviando campos financieros solo si cambiaron.
- **WhatsApp (`integrations/whatsapp-n8n/workflow.json`):** edición de monto y cuotas (`1..240` + botones `1/3/6` + atajos naturales) en compras con tarjeta desde `editar`, resumen `Antes → Después` y mensaje claro ante error `409`.

### Cambiado

- **Roadmap:** cerrada Etapa 10, eliminados Looker Studio e importación CSV/Excel, y organizada Etapa 11 (pagos de tarjeta desde WhatsApp, detección de duplicados y soporte multi-hogar).

## [2.3.0] - 2027-01-02

Versión menor de pulido UX en Web/PWA: rediseño de **Categorías y Etiquetas**, mejora del *swipe* en iOS Safari, bloqueo del cambio de tipo al editar un movimiento y organización de la **Etapa 10** en el roadmap.

### Agregado

- **Categorías y Etiquetas (`CategoriesSection` / `CategoryFormModal`):**
  - Secciones **Gastos**, **Ingresos** y **Etiquetas** convertidas en acordeones colapsables (`Gastos` abierto por defecto).
  - Edición de etiquetas (nombre y color) con vista previa del badge en vivo.
  - Modal unificado con 3 pestañas al crear (**`Gasto` / `Ingreso` / `Etiqueta`**), eliminando el formulario inline de etiquetas.
  - Gestos *swipe* en etiquetas (`Eliminar`) con tap para editar y botones inline en desktop (`md:`).
- **Recurrentes:** acción **`Pausar` / `Activar`** disponible en *swipe* mobile y en los botones inline de desktop.
- **Roadmap:** nueva **Etapa 10** con el backlog pendiente (soporte multi-hogar, edición financiera de compras con tarjeta, Looker Studio, importación CSV/Excel y detección de duplicados).

### Cambiado

- **Movimientos (`TransactionModal`):** ocultado el selector de tipo (**`Gasto` / `Ingreso` / `Transferencia`**) al editar un movimiento existente; el título ahora refleja el tipo fijo (`Editar gasto`, `Editar ingreso` o `Editar transferencia`). Para cambiar el tipo se anula el movimiento y se crea otro.
- **Modales de edición:** removidos los toggles duplicados de activar/desactivar en **Categorías**, **Presupuestos** y **Recurrentes** (se gestiona vía *swipe* en mobile y botones inline en desktop).

### Corregido

- **Swipe en iOS Safari (`SwipeableRow`):** las bandejas ahora se desmontan al cerrarse y se recortan dinámicamente según el ancho revelado; se agregó `isolation: isolate` y `backfaceVisibility: hidden`, y se movieron `opacity-*` y `md:hover:bg-*` al contenido interno en los 7 listados para evitar transparencias o hovers pegajosos en iOS.

## [2.2.0] - 2027-01-02

Versión menor que completa la **Etapa 9** del roadmap: gestos *swipe* en mobile, invitaciones al hogar con enlace y código QR, y wizard de onboarding de usuario y hogar (migración `027`).

### Agregado

- **Panel Web / PWA (9A — Gestos *swipe*):**
  - Componente nativo reutilizable `SwipeableRow` (sin librerías externas) con lock de eje horizontal vs scroll vertical, cierre automático de filas hermanas y al hacer scroll, deshabilitado en desktop (`md:`).
  - Integrado en los **7 listados** (**Movimientos**, **Presupuestos**, **Objetivos**, **Recurrentes**, **Categorías**, **Cotizaciones**, **Tarjetas**): en mobile **tap** edita y **swipe** abre acciones secundarias; en desktop (`md:`) se mantienen los botones inline visibles.
- **Invitaciones al hogar (9B — Migración `027` + API + Web):**
  - Tabla `household_invitations` (`migrations/027_household_invitations.sql`) que almacena únicamente `token_hash` (SHA-256), con control de rol (`admin`/`member`), correo opcional, usos máximos, expiración y revocación.
  - Endpoints autenticados `GET /household/invitations`, `POST /household/invitations` y `DELETE /household/invitations/:invitationId` (`owner`/`admin`).
  - Endpoints públicos con rate-limit `GET /invitations/:token` y `POST /invitations/:token/accept` (habilitados incluso con `ALLOW_PUBLIC_REGISTRATION=false`).
  - Sección **Invitaciones al hogar** en **Más → Hogar** con modal para generar enlace compartible + **código QR SVG** (renderizado seguro vía `data:image/svg+xml`), copiar/compartir y revocar con confirmación inline.
  - Pantalla pública `/unirse/:token` (`JoinHouseholdPage`) para aceptar invitaciones y crear la cuenta.
- **Onboarding de usuario y hogar (9C — API + Web):**
  - Endpoints públicos `GET /auth/config` y `POST /auth/register` controlados por `ALLOW_PUBLIC_REGISTRATION` (default `false`; pasar a `true` al abrir registro público).
  - Registro atómico en una transacción SQL: crea usuario (Argon2id), hogar, membresía `owner` y siembra las **14 categorías iniciales** del hogar (`seedDefaultHouseholdCategories`).
  - Wizard guiado `/registro` (`OnboardingPage`) de 4 pasos (cuenta → hogar → cuentas iniciales saltable → preferencias saltable) que mantiene el flujo activo tras autenticar en el paso 2; enlace visible en `LoginPage` solo cuando `publicRegistrationEnabled` es `true`.
- **Documentación:** actualizados `docs/api-v1.md`, `README.md` y `ROADMAP.md` (Etapa 9 completada, `27/27` migraciones, nota de `ALLOW_PUBLIC_REGISTRATION=true` para lanzamiento público y soporte multi-hogar movido al backlog).

## [2.1.0] - 2027-01-02

Versión menor enfocada en corrección de movimientos (incluyendo compras con tarjeta), protección de aportes a objetivos y mejoras de UX en Web y WhatsApp/n8n.

### Agregado

- **API + Migración `026` (`migrations/026_void_credit_card_purchase.sql`):**
  - Edición de metadata (`categoryId`, `description`, `notes`, `tagIds`) en compras con tarjeta vía `PATCH /transactions/:transactionId` (rechaza campos financieros con `409 TRANSACTION_REQUIRES_SPECIALIZED_OPERATION`).
  - Anulación lógica segura (`POST /transactions/:transactionId/void`) de compras con tarjeta sin pagos aplicados: elimina cuotas, limpia resúmenes vacíos y conserva `credit_card_purchases` (FK de idempotencia); rechaza con `409 CREDIT_CARD_PURCHASE_HAS_STATEMENT_PAYMENTS` si algún resumen afectado ya tiene pagos.
  - Protección en `PATCH /transactions/:transactionId` contra cambios financieros/estructurales en transferencias vinculadas a aportes de objetivos de ahorro (`409`), permitiendo editar solo `description`, `notes` y `tagIds`.
- **WhatsApp + n8n:**
  - Comando `editar` sobre los últimos 5 movimientos editables (lista interactiva o `1..5`, metadata en compras con tarjeta, lookup de cotización al cambiar de moneda, resumen `Antes → Después`, `PATCH` mínimo).
  - Columnas idempotentes `draft_mode`, `target_transaction_id` y `original_snapshot` en `whatsapp_integration.transaction_drafts`.
  - Botón **`Corregir`** siempre disponible en confirmaciones (`create` vía `CORRECT_DRAFT`/`CORR_FIELD:*` y `edit` renombrando `'Cambiar otro'`).

### Cambiado

- **Panel Web / PWA:**
  - Header muestra el nombre de usuario (`displayName`, con el correo en tooltip) en lugar del correo.
  - Campo de cuotas (`#tx-installments`) acepta exclusivamente dígitos (`type="text"`, `inputMode="numeric"`, `maxLength={3}`).
  - En **Movimientos**, el preset `Hoy` se reemplazó por **`Hasta hoy`** como filtro inicial por defecto (manteniendo `Todas` primero) para ocultar cuotas futuras.
  - `TransactionModal` restringe campos financieros en compras con tarjeta con banner informativo y cuotas solo lectura; `VoidTransactionModal` advierte el impacto sobre cuotas y resúmenes.
- **WhatsApp + n8n:**
  - Listas de cuentas compactas `Cuenta - Titular` (`<= 24` chars, sin sufijo cuando no hay titular) y sin subtítulo.
  - Nombres simplificados en los 4 workflows (`Finanzas · Bot WhatsApp`, `Finanzas · Cron Cotizaciones (08:00)`, `Finanzas · Cron Recurrentes (09:00)`, `Finanzas · Cron Alertas (10:00)`).

### Corregido

- **WhatsApp + n8n:**
  - Detección de cuentas origen/destino en transferencias con infinitivos (`transferir`, `pasar`, `mover`, `enviar`, `mandar`), cuentas multi-palabra, aliases (`mp`, `efectivo`, `cash`, `plata`, `fondo`), posesivos (`mi`/`mis`), titular del remitente en prompts de Gemini, desempate por moneda base (`UYU`), exclusión de tarjetas de crédito en transferencias y reset de origen preliminar si Gemini descubre `transfer`.
  - Preservación de `webhookId`s en `integrations/whatsapp-n8n/workflow.json` para evitar rutas con prefijo al importar por CLI en n8n v2.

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
