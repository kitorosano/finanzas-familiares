# Roadmap — Finanzas Familiares

Este documento describe los pasos pendientes para completar el backend v1 y construir la experiencia completa de Finanzas Familiares.

El objetivo es mantener una separación clara entre la API, la base de datos y los distintos canales desde los que se utilizará el sistema.

## 1. Cierre del backend v1

El backend ya cuenta con los módulos principales para gestionar las finanzas del hogar. Antes de considerarlo estable, quedan las siguientes tareas:

- [x] Revisión integral de seguridad, autenticación, autorización y aislamiento por hogar.
- [x] Revisión de consistencia financiera y concurrencia.
- [x] Revisión de migraciones y procedimiento de despliegue (`scripts/apply-migrations.sh`, 30/30 aplicadas).
- [x] Verificación final de `npm run typecheck` y `npm run build`.
- [x] Documentación de endpoints, payloads y errores ([docs/api-v1.md](./docs/api-v1.md) y [docs/backend-v1-scope.md](./docs/backend-v1-scope.md)).
- [x] Preparación de versión v1 y despliegue estable (`v1.0.0`).

El objetivo de esta etapa es cerrar el alcance actual, no seguir agregando funcionalidades que puedan postergarse.

## 2. Arquitectura general del producto

La arquitectura prevista utiliza PostgreSQL como fuente única de verdad y la API como punto central de acceso a los datos.

```text
                 ┌──────────────────┐
                 │    PostgreSQL    │
                 │  Fuente única    │
                 └────────┬─────────┘
                          │
                 ┌────────▼─────────┐
                 │    API Fastify   │
                 │ Lógica financiera│
                 └────────┬─────────┘
                          │
          ┌───────────────┼────────────────┐
          │               │                │
   ┌──────▼──────┐ ┌──────▼──────┐ ┌───────▼────────┐
   │ WhatsApp    │ │ Aplicación  │ │ Integraciones  │
   │    n8n      │ │    Web     │ │  y reportes    │
   └─────────────┘ └─────────────┘ └────────────────┘
```

Los distintos canales no deben implementar lógica financiera por su cuenta. Deben comunicarse con la API, que será responsable de validar y registrar las operaciones.

### Componentes

- **PostgreSQL:** almacenamiento central de cuentas, movimientos, presupuestos y demás información.
- **API:** lógica de negocio, validaciones, permisos y operaciones financieras.
- **WhatsApp + n8n:** registro conversacional de movimientos y automatizaciones.
- **Aplicación web:** interfaz principal para consultar, administrar y analizar las finanzas.
- **Reportes:** visualizaciones y análisis complementarios.

## 3. Despliegue de la API

- [x] Preparar entorno de producción en el VPS.
- [x] Configurar variables de entorno y secretos.
- [x] Configurar PostgreSQL y persistencia.
- [x] Desplegar la API mediante Docker Compose (red interna con n8n).
- [x] Configurar dominio y HTTPS mediante proxy inverso (`https://finanzas.kebu.dev/api` vía Traefik con `StripPrefix=/api` y `REFRESH_COOKIE_PATH` configurable).
- [x] Verificar health check, readiness y conectividad.
- [x] Definir estrategia de backups, recuperación y limpieza de pruebas (`scripts/backup-db.sh`, `scripts/restore-db.sh`, `scripts/reset-transactions.sh` y cron diario).

## 4. Integración con WhatsApp

**Objetivo:** poder registrar movimientos financieros desde una conversación de WhatsApp, sin necesidad de abrir la aplicación.

La integración utilizará n8n como orquestador entre WhatsApp y la API. El contrato técnico detallado se encuentra en [docs/whatsapp-n8n-contract.md](./docs/whatsapp-n8n-contract.md).

### Modalidad de interacción

Se propone un sistema híbrido que combine lenguaje natural y flujo guiado.

**A. Registro mediante lenguaje natural**

El usuario puede escribir mensajes como:

- "Gasté 350 pesos en combustible con Itaú".
- "Hoy cobré 25.000 pesos de sueldo".
- "Transferí 2.000 pesos desde Prex a BROU".
- "Compré algo de 40 dólares con la tarjeta".

El sistema interpreta el mensaje e identifica los datos de la operación.

**B. Completar información faltante**

Si el mensaje contiene información incompleta, el sistema no debe descartar lo que ya entendió ni obligar al usuario a comenzar de nuevo.

Debe conservar un borrador de la operación y preguntar únicamente por los datos que falten.

Ejemplo:

Usuario: "Gasté 350 pesos".

Bot: "¿Desde qué cuenta realizaste el gasto?"

Usuario: "Itaú débito".

Bot: "¿En qué categoría lo registramos?"

Usuario: "Combustible".

Bot: "Voy a registrar un gasto de $350 desde Itaú Débito, categoría Combustible. ¿Confirmás?"

**C. Flujo guiado explícito**

También debe existir una forma de iniciar un registro paso a paso, sin tener que redactar una descripción completa.

Por ejemplo, mediante comandos o palabras clave:

- `registrar`
- `nuevo gasto`
- `nuevo ingreso`
- `transferencia`

El flujo guiado solicita los datos en un orden definido.

### Comportamiento recomendado

- [x] Interpretar mensajes en lenguaje natural (texto y notas de voz vía Gemini `gemini-3.5-flash-lite`, titular por defecto según teléfono y sinónimos de categorías).
- [x] Detectar el tipo de operación: ingreso, gasto o transferencia (con o sin preposición `"de"`).
- [x] Extraer los datos identificables.
- [x] Consultar la API para obtener cuentas, categorías y opciones válidas.
- [x] Detectar qué campos obligatorios faltan (incluyendo tipo de cambio cuando no hay cotización cargada).
- [x] Preguntar solamente por los campos faltantes (con desplegables interactivos paginados para cuentas y categorías).
- [x] Mantener el estado de la operación mientras se completa (`whatsapp_integration.transaction_drafts`).
- [x] Mostrar un resumen antes de confirmar.
- [x] Registrar la operación únicamente después de la confirmación (con `Idempotency-Key`).
- [x] Informar el resultado del registro al usuario.
- [x] Permitir cancelar una operación en curso.
- [x] Permitir corregir un campo puntual del borrador sin cancelar (`era 600`, `cambiar categoría`, `cambiar cuenta`, `cambiar detalle`) y botón **`Corregir`** siempre disponible en confirmaciones (`create` y `edit`).
- [x] Editar cualquiera de los últimos 5 movimientos editables (`editar` / `1..5`, metadata en compras con tarjeta, lookup de cotización y resumen `Antes → Después`).
- [x] Listas compactas de cuentas (`Cuenta - Titular`, sin subtítulo) y detección mejorada de transferencias/cuentas/titulares (infinitivos, aliases, `mi`/`mis`, exclusión de tarjetas en transferencias, desempate `UYU` y remitente en Gemini).
- [x] Consultas rápidas por WhatsApp (`saldo`, `resumen`, `ultimos`, `ayuda`).

La palabra clave debe servir como una forma explícita de iniciar el flujo guiado, no como requisito para utilizar lenguaje natural.

### Consideraciones técnicas

- n8n recibe y procesa los mensajes.
- La API proporciona cuentas, categorías y datos necesarios para validar la operación.
- El estado de una conversación debe persistirse para poder continuar un registro incompleto.
- La API sigue siendo responsable de validar y guardar las transacciones.
- Deben evitarse registros duplicados por reintentos o mensajes repetidos.

## 5. Aplicación web

**Objetivo:** disponer de una interfaz central para administrar y consultar las finanzas del hogar.

La **Fase 1 (MVP)** y la **Fase 2 (módulos avanzados + gráficas)** están desplegadas como PWA mobile-first (React + Vite + Tailwind + Flowbite) en `https://finanzas.kebu.dev` (`web/`).

Funcionalidades previstas:

- [x] Autenticación de usuarios (ambos miembros con contraseña configurada).
- [x] Dashboard financiero con gráficas (gastos por categoría, flujo ingresos vs gastos, composición de patrimonio, ejecución de presupuestos, objetivos activos y próximos vencimientos).
- [x] Gestión de cuentas (grilla 2 columnas clickeable, titular editable y ordenamiento inteligente).
- [x] Registro y consulta de transacciones **agrupadas por fecha**, con **presets rápidos de fecha** (`Hasta hoy` por defecto tras `Todas`), chips removibles de filtros avanzados, **búsqueda de texto libre**, **etiquetas libres** (asignación múltiple y filtrado), **campo de cuotas solo numérico**, y edición de metadata + anulación segura en compras con tarjeta.
- [x] Administración de categorías (propias del hogar, editables con estado activo/inactivo en modal y borrables sin uso) y **etiquetas** (`Más → Categorías`).
- [x] Gestión de tarjetas y estados de cuenta (cuotas, **proyección futura de cuotas a 6/12 meses por tarjeta**, pagos, anticipos y edición directa de límite/cierre/vencimiento).
- [x] Presupuestos (CRUD, **edición por tap** con estado activo/inactivo en modal y seguimiento por categoría/período).
- [x] Objetivos de ahorro (CRUD, aportes y anulación).
- [x] Administración de transacciones recurrentes (CRUD, **edición por tap**, ejecución manual y drawer expandible de historial con filtro por recurrencia).
- [x] Historial de cotizaciones **agrupado por fecha** con filtros por moneda/fecha, **paginador de 10 registros**, edición al tocar la fila y **eliminación con confirmación inline** (`DELETE /exchange-rates/:exchangeRateId`).
- [x] Visor de auditoría con **paginador de 10 registros (`offset`/`total`)** retrocompatible con cursor, **agrupación por fecha** y filtros por acción, entidad y rango de fechas (`createdFrom`/`createdTo`).
- [x] Identidad visual, PWA instalable (Android, iOS y Desktop), header con **nombre de usuario (`displayName`)**, navegación sincronizada por URL, **barra inferior personalizable de 2 a 5 accesos** (`Inicio` y `Más` fijos + hasta 3 espacios configurables), **FAB contextual animado**, pull-to-refresh en iOS/Android, **modo privacidad** (ocultar montos) y pantallas dedicadas **Históricos** (`/historicos`), **Liquidez** (`/liquidez`), **Apariencia** (`/mas/apariencia`, selector manual de tema `Claro` / `Oscuro` / `Sistema`), **Notificaciones** (`/mas/notificaciones`) y **Usuario** (`/mas/usuario`: perfil con `PATCH /auth/me`, cambio de contraseña y cierre de sesión).
- [x] Configuración del hogar y sus miembros (datos base del hogar, moneda base, zona horaria y listado de miembros en `Más → Hogar`; umbrales de alertas separados en `Más → Notificaciones`).

La aplicación debe consumir exclusivamente la API para las operaciones financieras.

## 6. Reportes e integraciones complementarias

Estas funcionalidades pueden desarrollarse una vez que los canales principales estén operativos.

- [x] Reportes y estadísticas avanzadas por período, categoría y cuenta (comparativa mensual de gastos por categoría y tasa de ahorro).
- [x] Evolución histórica de ingresos, gastos y patrimonio (`GET /dashboard/trends` 3–12 meses y selector `6 meses` / `1 año` en pantalla **Históricos**), **proyección futura de cuotas de tarjetas** (`GET /credit-cards/installments-projection`) y **cálculo de Disponible real** (`GET /dashboard/available-balance` en pantalla **Liquidez**).
- [x] Notificaciones y automatizaciones mediante n8n (crons diarios de cotizaciones, transacciones recurrentes y alertas proactivas por WhatsApp de vencimientos de tarjetas y presupuestos en `integrations/n8n-crons/`).
- [x] Importación automática de cotizaciones desde fuentes externas (`open.er-api.com` vía n8n).

## 7. Orden de trabajo recomendado

1. **Cerrar backend v1:** revisar seguridad, integridad financiera, migraciones y documentación.
2. **Desplegar la API:** dejar un entorno estable y accesible desde internet.
3. **Integrar WhatsApp + n8n:** construir y probar el registro conversacional de movimientos.
4. **Desarrollar la aplicación web:** implementar la interfaz de administración y consulta.
5. **Agregar reportes y automatizaciones:** ampliar el sistema una vez que los canales principales estén funcionando.

## 8. Criterio de alcance

No todas las funcionalidades de este roadmap son necesarias para lanzar la primera versión utilizable del producto.

La prioridad es contar con:

- Un backend estable.
- Una base de datos consistente.
- Un canal confiable para registrar movimientos.
- Una interfaz para consultar y administrar las finanzas.

Las importaciones bancarias, reportes avanzados y automatizaciones adicionales pueden incorporarse progresivamente.

## 9. Etapa 9 — UX mobile, onboarding e invitaciones

- [x] **Acciones por gesto swipe en listados:** acciones al deslizar (izquierda/derecha) en mobile en los 7 listados principales (movimientos, presupuestos, objetivos, recurrentes, categorías, cotizaciones y tarjetas), manteniendo *tap para editar* y botones inline en desktop.
- [x] **Onboarding de usuario y hogar:** flujo guiado de 4 pasos (`/registro`) con seed automático de 14 categorías base, cuentas iniciales y preferencias. Controlado por `ALLOW_PUBLIC_REGISTRATION` (default `false`; cambiar a `ALLOW_PUBLIC_REGISTRATION=true` al abrir al público).
- [x] **Invitaciones al hogar:** generación, listado, revocación y aceptación de invitaciones por enlace compartible o código QR desde `Hogar` (`/unirse/:token`), con almacenamiento exclusivo del hash SHA-256.

## 10. Etapa 10 — Edición financiera de compras con tarjeta

Alcance único de esta etapa:

- [x] **Edición financiera de compras con tarjeta de crédito:** permitir modificar monto, fecha, tipo de cambio (moneda extranjera) y cantidad de cuotas de una compra ya registrada, recalculando cuotas y resúmenes atómicamente en PostgreSQL, protegiendo resúmenes con pagos imputados y limpiando resúmenes vacíos.
- [x] **Créditos/ingresos en tarjetas de crédito aplicados al resumen:** los ingresos confirmados en una tarjeta (devoluciones, bonificaciones, cashback) descuentan automáticamente del resumen del cierre correspondiente a su fecha (aislado por tarjeta y moneda), y cualquier excedente (sobregiro) queda como saldo a favor aplicado automáticamente a los meses posteriores (`migrations/029_credit_card_income_credits.sql`).
- [x] **Pagos de tarjeta multimoneda (mismo banco y titular) y fix de scroll en iOS:** restringido el pago a cuentas `bank` del mismo banco y titular, habilitados pagos cruzados (`UYU ↔ USD`) con cotización editable y preview exacto del débito (`migrations/030_cross_currency_credit_card_payments.sql`), y corregido el bloqueo de scroll en iOS tras cerrar `StatementsDrawer`.

## 11. Etapa 11 — Próximas versiones / Backlog

- [ ] **Comisiones en transferencias:** evaluar y permitir registrar un movimiento de gasto asociado por la comisión aplicada cuando una transferencia requiera costo.
- [ ] **Pagos de tarjeta de crédito desde WhatsApp:** permitir registrar pagos de estados de cuenta de tarjetas de crédito desde el flujo conversacional de WhatsApp.
- [ ] **Detección de posibles transacciones duplicadas:** alerta preventiva al registrar y/o revisión de movimientos potencialmente repetidos (evaluar como fix liviano o feature completo según alcance).
- [ ] **Soporte multi-hogar por usuario:** permitir que una misma cuenta pertenezca a más de un hogar, aceptar invitaciones sin crear un usuario nuevo y cambiar entre hogares desde `Hogar`.
