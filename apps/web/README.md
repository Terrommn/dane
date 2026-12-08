# apps/web — Mini App, web y PWA (un solo build)

React 19 + Vite 8 + TypeScript 7 (estricto) + React Router 8 + TanStack Query 5 + React Hook Form + Zod 4 +
Tailwind 4 + Recharts + vite-plugin-pwa (Workbox) + idb. Lint/formato con Biome 2. Pruebas con Vitest 5 + jsdom +
fake-indexeddb + Testing Library.

## Ejecutar

```bash
scripts/dev-db.sh start                         # PostgreSQL local (raíz del repo)
set -a; source .env; set +a; cargo run -p server  # API en 127.0.0.1:8080
pnpm -C apps/web dev                             # http://localhost:5180 (proxy /api → 8080)
```
`DANE_API_URL=http://127.0.0.1:8099 pnpm -C apps/web dev -- --port 5174` para usar otro puerto de API/web.
`PUBLIC_BASE_URL` del server debe ser el origen de la web (dev-login exige origen local).

Comandos: `pnpm -C apps/web typecheck | lint | test | build | preview`. `pnpm -C apps/web icons` regenera los PNG
de la PWA (Node puro, sin dependencias).

## Estructura

```
src/
  app/          App (rutas), nav, queryClient
  layout/       AppShell (barra lateral con secciones colapsables y modo riel en escritorio, preferencias en
                localStorage; barra inferior Hoy · ＋ · Menú en móvil, oculta en el
                check-in guiado; BackButton de Telegram), NavIcons, aviso de actualización
  components/ui Button, Field (Text/TextArea/Select/Checkbox/Radio), Dialog/ConfirmDialog, States (vacío/carga/error/QueryState),
                DataTable (filtro sin acentos, orden, paginación; tarjetas en móvil), Display (ProgressBar, KpiCard, Card,
                PageHeader, Badge), DatePicker, Toast, SaveStatus, ConflictDialog
  lib/          api (openapi-fetch + Bearer/CSRF/Idempotency-Key), session (solo memoria), errors, telegram, format
  lib/offline/  db (IndexedDB por usuario), store (borradores + cola), hooks (useDraft, useSyncQueue)
  features/     home (Inicio + fondo Blueprint), today (Hoy + GuidedCheckin), auth, daily, goals, habits, tasks,
                reviews, finance, people, content, readings, projects, notes, settings, install, more, dashboard
```

## Inicio y check-in guiado

* **Inicio** (`features/home/HomePage.tsx`, ruta `/`): saludo por hora local, resumen del día (`dayBrief`), botón al
  check-in guiado y tarjetas (objetivo del mes, hábitos de hoy, racha, peso) con interruptores de hábitos
  (`PUT`/`DELETE /habits/{id}/entries/{date}`). Las funciones puras (`greeting`, `recordStreak`, `dayBrief`…) tienen
  pruebas en `home.test.ts`.
* **Fondo de planos** (`features/home/Blueprint.tsx`): edificio isométrico en SVG; cada arista es un `<path>` con
  `pathLength=1`. Web Animations API: dibuja una vez y luego repite abrir pisos → líneas hacia fuera en la dirección
  de su pared → regreso → cerrar, sin redibujar. Clic en el fondo: onda y "respiro" de la cuadrícula (se ignora sobre
  controles y elementos con `data-card`). Solo escritorio (`md:`), `prefers-reduced-motion` lo deja estático.
  Rendimiento: nada de `backdrop-filter` encima de esta capa (trababa los cuadros), `contain:strict` y
  `will-change:transform`.
* **Check-in guiado** (`features/today/GuidedCheckin.tsx`, `/hoy?guiado=manana|noche`): lista configurable en la mañana; pasos con Atrás/Siguiente en la noche;
  reutiliza `useDraft`, la cola offline y el diálogo de conflicto del formulario completo. Al terminar marca
  `morning_done` / `evening_done` y vuelve a Inicio.
* **Tema Ámbar**: variables en `src/index.css` bajo `:root:not([data-telegram])`; dentro de Telegram se usa el tema
  del cliente (`--tg-*`).

## Decisiones

* **Sesión**: Mini App → `POST /auth/telegram/miniapp` con `Telegram.WebApp.initData` sin modificar; el Bearer vive
  solo en memoria y se renueva con initData ante un 401. Web/PWA → cookie HttpOnly + `X-CSRF-Token` leído de
  `dane_csrf` en mutaciones. Nunca se guardan tokens en localStorage (solo el `user_id`, para detectar cambio de cuenta).
* **Telegram**: el script oficial se carga solo si la URL trae `tgWebAppData`/`tgWebAppStartParam`; sin initData
  firmado no hay modo Mini App. Tema (`themeParams` → `--tg-*`), safe areas (`safeAreaInset` + `contentSafeAreaInset`,
  eventos ≥ 8.0), BackButton (≥ 6.1). Fecha objetivo: `?date=` o `start_param` `checkin_YYYY-MM-DD` (validada).
* **Idempotency-Key** automática en cada mutación; la cola offline reutiliza la misma clave al reintentar y genera
  una nueva solo cuando cambia el cuerpo (resolución de conflicto).
* **Offline**: base IndexedDB `dane-offline-<user_id>` (borradores + cola). Estados: `draft` (solo dispositivo),
  `pending` (en cola), `saved` (confirmado por el servidor), `conflict` (409 con `current`), `error` (4xx de
  validación). Sincroniza al abrir, al reconectar y al volver a primer plano; no usa Background Sync. Orden estricto
  de la cola (marca de tiempo monotónica). Logout: avisa si hay pendientes, permite sincronizar antes y borra la base
  del usuario y la caché de consultas. Cambio de cuenta: se descartan los datos locales de la cuenta anterior con aviso.
* **Service worker**: `registerType: "prompt"`; precache solo del app shell; `NavigationRoute` con denylist de
  `/api`, `/internal`, `/healthz`, `/readyz`; sin `runtimeCaching` → ninguna respuesta privada en caché. La
  actualización espera a que el usuario la acepte; los borradores sobreviven porque viven en IndexedDB.
* **Compatibilidad verificada**: TypeScript 7.0.2 compila el proyecto (`tsc --noEmit`); `openapi-typescript` declara
  peer `typescript ^5` pero solo se usa en `packages/api-client`, no aquí. `biome migrate` convertía
  `recommended: true` en `preset: "none"`; se fijó `preset: "recommended"` (verificado con una sonda de lint).

## API para la fase 2

```ts
const { draft, status, saveDebounced, submit, clear } = useDraft<CheckinForm>("checkin", date);
saveDebounced(form, serverVersion);                       // borrador local
await submit("PUT", `/checkins/${date}`, body, version);  // cola + sincronización
<SaveStatus status={status} />
const q = useSyncQueue();  // items, pending, conflicts, errors, flush, resolve(id, r), drop(id), online
```

### Rutina configurable
`/rutina` permite elegir plantilla, seleccionar y ordenar hábitos, configurar casilla/dato obligatorio/contador y cambiar la hora del mensaje matinal. Está enlazada desde Hoy y Hábitos. `/hoy?guiado=manana` usa una sola lista móvil (`features/routines/MorningChecklist.tsx`) y el mismo borrador, cola y conflictos de Hoy. La noche conserva el flujo guiado. Los incrementos decimales se suman como milésimas enteras. Un guardado fallido mantiene al usuario en la pantalla.

### Activación de actualizaciones PWA
`layout/UpdatePrompt.tsx` activa el worker en espera y solo recarga al recibir su estado `activated`, mediante `activateWaitingWorker`. No depende de `controlling/isUpdate`: una página abierta desde su primera carga puede no tener controlador y aun así recibir una versión en espera. La recarga de la librería se delega a la acción explícita; no se recarga automáticamente desde otra pestaña. La espera tiene límite, estado de progreso y error recuperable.

## Configuración de Inicio

`HomePage` ofrece «Mi configuración» → `/ajustes#mi-inicio`. `HomeSection` guarda indicadores booleanos `home_*` dentro de `UserSettings.modules`, conservando las demás claves; `homePreferences.ts` define las opciones. Ausencia de una clave mantiene la sección visible. Se reutilizan la persistencia por cuenta y los conflictos de versión de ajustes, sin nueva API ni almacenamiento local. El acceso a configuración permanece disponible aunque se oculten todas las secciones.

### Diseño Salvia de producción
`features/home/HomePage.tsx` y `home-salvia.css` renderizan el dashboard con `useDayView` y `useDashboard`: prioridad desde tareas pendientes, agenda real, rutina de la cuenta con cantidades y estado, objetivo y peso. Se conservan helpers exportados y navegación a los formularios existentes. Hábitos cuantitativos o acciones offline abren Mi día para usar sus validaciones y cola. Las acciones simples mantienen API, conflictos y estados de error. Se refrescan datos cada minuto solo con conexión y pestaña visible.

`layout/AppShell.tsx` y `salvia-shell.css` conservan rutas, módulos, grupos, preferencias de plegado, accesos móviles, Mini App, sincronización y actualización PWA. Una sola superficie de selección CSS se posiciona sobre el enlace activo. El riel es predeterminado sin sobrescribir una preferencia guardada. `components/liquid/SoftLogo.tsx` anima los tres círculos con un giro de 22 s y reduce-motion. Se retiraron el laboratorio, el bypass de sesión de desarrollo y el shader Waterline; no hay interfaces ficticias en Inicio.

`features/settings/PersonalSettingsButton.tsx` usa preferencias reales `/settings`, versión y resolución de conflictos en un diálogo nativo anclado al botón (apertura de 440 ms). La página completa `/ajustes` sigue disponible, también en móvil. Los nombres de cuenta vienen de `/me`; no hay perfiles personales hardcodeados. Las opciones nuevas `home_priority`, `home_agenda` y `home_routine` son claves booleanas de `settings.modules`; ausencia = visible.

`index.css` centraliza tokens Salvia y componentes comunes. Se conserva `data-theme` de Telegram, esquema de sistema como fallback, safe areas y navegación nativa. La PWA abre `/`; los enlaces del bot continúan apuntando a su destino específico. Sin nuevas dependencias ni cambios de esquema/API.

### Apariencia
`ThemeSelector` aparece en los ajustes rápidos y completos. `lib/theme.ts` persiste la elección local y resuelve su prioridad sobre el esquema de Telegram; Sistema usa Telegram dentro de la Mini App y el esquema del sistema en la web. No requiere cambios de API.

El selector de apariencia también está visible directamente en la cabecera de Inicio, tanto en móvil como en escritorio.
