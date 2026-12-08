# Configuración que te toca hacer a ti

Todo lo de esta página requiere tus cuentas, dispositivos o decisiones de gasto, por eso no está automatizado.
El resto (código, migraciones, pruebas) ya está hecho y verificado con `pnpm verify`.
Convención: `DOMAIN` es tu dominio público (ej. `dane.tudominio.com`); `PUBLIC_BASE_URL=https://DOMAIN`.

## 0. Probar todo localmente (sin cuentas externas)
```bash
cd dane            # raíz del repo
pnpm install
pnpm dev            # PostgreSQL local :5433 + API :8080 + web :5180 (+ bot si pones token)
```
* Abre http://localhost:5180 → **Entrar en modo desarrollo** con el ID `111` (tu cuenta de pruebas), o
  **Explorar con datos demo** para ver todos los módulos poblados con datos ficticios marcados `[DEMO]`.
* Para usar tu ID real de Telegram en local, ponlo en `.env` → `ALLOWED_TELEGRAM_IDS=111,<tu_id>`.
* Bot en local: usa un **bot de pruebas propio** (otro token). Con el token de producción, el bot local y el de
  Railway se pelean los mensajes (Telegram permite un solo lector por bot en modo polling).
* Verificación completa: `pnpm verify` (Rust, contrato, web, E2E con Chrome, backup/restore).
* Sin Docker: `brew install postgresql@17`. Con Docker: `USE_DOCKER_DB=1 pnpm dev`.

Comprobación: la pantalla **Hoy** guarda un check-in ("✓ Guardado"), **Dashboard** lo refleja y `/ajustes` muestra
"Telegram: chat no conectado" hasta completar el paso 2.

## 1. Tu ID de Telegram (allowlist)
1. En Telegram, escribe a `@userinfobot` (o `@RawDataBot`) y copia tu **Id** numérico (no es tu @usuario).
   En Telegram Desktop también: Ajustes → Avanzado → Experimental → "Show Peer IDs in Profile".
2. `ALLOWED_TELEGRAM_IDS=<tu_id>`; varios, separados por comas **sin espacios ni llaves**: `111111111,222222222`.
   En producción no puede quedar vacío. En Railway se edita en el servicio `server` → Variables (redepliega solo).
3. Cada ID de la lista es una persona con **su propia cuenta y datos separados**. No necesita su propio bot: comparte
   el enlace `https://t.me/<usuario_del_bot>`, la persona toca **Start** y la cuenta se crea sola. Nunca compartas el
   token del bot. Alguien fuera de la lista recibe "Este bot es privado.".

Comprobación: con un ID fuera de la lista, la Mini App y el login web responden "Esta cuenta de Telegram no tiene acceso".

## 2. Bot de Telegram
1. `@BotFather` → `/newbot` → nombre y usuario (termina en `bot`). Copia el token.
2. Variables: `TELEGRAM_BOT_TOKEN=<token>`, `TELEGRAM_BOT_USERNAME=<usuario_sin_@>`.
3. Los comandos (`/start`, `/menu`, `/daily`, `/checkin`, `/objetivos`, `/dump`, `/gasto`, `/ingreso`,
   `/weekly_review`, `/log_session`, `/dashboard`, `/settings`, `/help`, `/pause`, `/resume`) los registra el bot solo
   al arrancar (`setMyCommands`). Escribir `hola` o `menú` también abre el menú de botones.
4. **Local (polling):** `TELEGRAM_MODE=polling` en `.env` y `pnpm dev`. Escribe `/start` al bot.
   Los botones serán enlaces normales a `http://localhost:5180/...` (Telegram solo abre Mini Apps con **https**).
5. **Producción en Railway (polling):** el servicio `bot` corre con `TELEGRAM_MODE=polling`; no hay webhook que
   configurar (ver `DEPLOY.md` §A).
6. **Producción en VPS (webhook):** lo configura `infra/compose.prod.yml` (`TELEGRAM_MODE=webhook`,
   `WEBHOOK_PUBLIC_URL=https://DOMAIN/telegram/webhook`, `WEBHOOK_SECRET=$(openssl rand -hex 24)`). El bot borra el
   webhook en modo polling y lo registra en modo webhook; nunca ambos.

Comprobación: `/start` responde con el menú de botones; en `/ajustes` aparece "chat conectado".
Webhook: `curl https://api.telegram.org/bot<TOKEN>/getWebhookInfo` → `url` correcta y sin `last_error_message`.

## 3. Mini App (dentro de Telegram)
Requiere HTTPS público (producción o túnel).
1. `@BotFather` → tu bot → **Bot Settings → Configure Mini App** → URL `https://DOMAIN/hoy`.
2. Opcional: **Menu Button** → `https://DOMAIN/hoy` con texto "Check-in".
3. Para probar desde tu computadora sin servidor: túnel HTTPS (p. ej. `cloudflared tunnel --url http://localhost:5180`),
   pon `PUBLIC_BASE_URL=<url del túnel>` y `COOKIE_SECURE=true`, desactiva `DEV_LOGIN_ENABLED` (el arranque lo exige
   con un origen no local) y reinicia `pnpm dev`.

Comprobación: abre el bot en el celular → botón de menú → la app abre en **Hoy** ya autenticada, con el tema de
Telegram. Un botón de un recordatorio viejo abre ese día y muestra "Estás editando el check-in del …".

## 4. Inicio de sesión web/PWA (Telegram Login · OIDC)
1. `@BotFather` → tu bot → **Login Widget** (Bot Settings).
2. Allowed origins: `https://DOMAIN`. Redirect URI exacto: `https://DOMAIN/api/v1/auth/oidc/callback`.
3. Copia **Client ID** y **Client Secret**: `OIDC_CLIENT_ID=…`, `OIDC_CLIENT_SECRET=…` (issuer por defecto
   `https://oauth.telegram.org`).

Comprobación: en el navegador, `https://DOMAIN/login` → **Iniciar sesión con Telegram** → vuelves autenticado y
`/ajustes` muestra las dos identidades (Mini App y web) en el **mismo** usuario.

## 4b. Asistente diario en Telegram
En la app: **Ajustes → Recordatorios en Telegram**.
* **Mensaje de la mañana** (activado, 07:00 por defecto): tareas de hoy y vencidas, eventos con hora y un botón al
  lista personal de la mañana. No se envía si ya completaste el check-in de la mañana.
* **Cierre del día** (21:00 por defecto): botón al check-in guiado de la noche; se omite si ya lo cerraste.
* **Avisos de eventos**: 5, 10, 15, 30 o 60 minutos antes de cada evento con hora de la agenda.
* `/pause` y `/resume` pausan y reanudan todos los mensajes automáticos.

Comprobación: al día siguiente llega el mensaje a la hora configurada; su botón abre `/hoy?guiado=manana`.

## 5. PWA instalada
* iPhone (Safari): Compartir → **Agregar a inicio**. Android (Chrome): menú → **Instalar app**. Escritorio (Chrome/Edge):
  ícono de instalar en la barra de direcciones. Instrucciones también en `/instalar`.

Comprobación: abre la app instalada, activa modo avión, edita el check-in → "Pendiente de sincronizar"; cierra y abre
la app sin red → el borrador sigue; quita modo avión → "✓ Guardado".

## 6. Google Calendar y Gmail (opcional, solo lectura)
1. https://console.cloud.google.com → proyecto nuevo → **APIs y servicios**: habilita *Google Calendar API* y *Gmail API*.
2. **Pantalla de consentimiento OAuth**: tipo *Externo*, en modo *Testing*, agrega tu correo como usuario de prueba.
   Scopes: `openid`, `email`, `.../auth/calendar.readonly`, `.../auth/gmail.readonly`.
3. **Credenciales → ID de cliente OAuth → Aplicación web**. Redirect URI exacto:
   `https://DOMAIN/api/v1/integrations/google/callback` (en local: `http://localhost:5180/api/v1/integrations/google/callback`).
4. `GOOGLE_CLIENT_ID=…`, `GOOGLE_CLIENT_SECRET=…`.
5. En la app: **Ajustes → Integraciones → Conectar Google**, elige calendarios.

Nota: con la app en modo *Testing*, Google vence el refresh token cada 7 días; reconecta en Integraciones cuando la
app marque "error" (Gmail es un scope restringido: publicarla exigiría verificación de Google).
Comprobación: "Sincronizar ahora" muestra eventos en la Agenda de Hoy (sin festivos) y sugerencias de personas.

## 7. ClickUp (opcional, solo lectura)
1. ClickUp → avatar → **Settings → Apps → API Token** → genera un token personal (`pk_…`).
2. Abre la vista de tareas que quieres usar; el `view_id` es la parte final de la URL (`…/v/l/<VIEW_ID>`).
3. En la app: **Ajustes → Integraciones → ClickUp**: token, `view_id`, tu ID de usuario y mapa de estados
   (`new` → abierta, `need info` → bloqueada, cerradas → hecha).

Nota: desconectar borra el token de la app, pero ClickUp no permite revocarlo por API: elimínalo también en ClickUp.
Comprobación: "Sincronizar" lista primero 3–5 tareas fáciles con su motivo, luego el resto y al final "need info".

## 8. Asistente de captura con IA (opcional)
1. https://console.anthropic.com → API Keys → crea una clave.
2. `ANTHROPIC_API_KEY=…` (modelo por defecto `LLM_MODEL=claude-haiku-4-5-20251001`).

Sin clave todo funciona en modo manual. Comprobación: `/gasto 250 gasolina ayer` en el bot → botón **Revisar** →
propuesta extraída con monto y fecha; nada se guarda hasta **Aplicar**.

## 9. Producción
Producción corre en Railway: sigue [`docs/DEPLOY.md`](DEPLOY.md) §A (servicios, variables y cómo se publica).
Las credenciales de los pasos 2, 4, 6 y 8 se guardan en Railway → servicio → **Variables**, nunca en el repo.
Si prefieres un VPS con Docker Compose, el runbook está en `DEPLOY.md` §B.

## 10. Importar tu vault real (opcional)
**Importar** → sube un ZIP de tu vault de Obsidian → revisa la simulación (qué se crea, advertencias, conflictos) → **Aplicar**.
Plantillas, comandos, scripts y valores de ejemplo no se importan. Puedes repetirla sin duplicar.

## Verificaciones con cuentas o dispositivos reales
| ID | Qué | Estado |
|---|---|---|
| X1 | Bot real: `setMyCommands`, `/start`, menú y recordatorios en el chat | ✅ verificado en producción (Railway) |
| X2 | Mini App en cliente real con initData real | ✅ verificado en producción |
| X3 | Webhook en producción | ➖ no aplica en Railway (polling); sigue vigente solo para el despliegue en VPS |
| X4 | Telegram Login OIDC real (consentimiento, redirect, misma identidad) | ✅ verificado en producción |
| X5 | PWA instalada en iPhone/Android: abrir sin red y sincronizar | ⏳ pendiente (paso 5) |
| X6 | Google Calendar/Gmail con tu cuenta | ⏳ pendiente: faltan credenciales de Google en producción (paso 6) |
| X7 | ClickUp con tu vista | ⏳ pendiente (paso 7) |
| X8 | Extracción con la API real de Anthropic | ⏳ pendiente (paso 8) |
| X9 | Construir imágenes y levantar producción | ✅ Railway construye `Dockerfile.railway` y `Dockerfile.railway.bot`; Compose + Caddy en VPS no se ha probado |
| X10 | Importar tu vault real | ⏳ pendiente (paso 10) |

## Rutina de la mañana por cuenta
Abre **Hoy → Configurar rutina**. Elige un punto de partida o guarda tu propia lista; ninguna plantilla modifica hábitos existentes ni la cuenta de otra persona. Agrega hábitos existentes o crea nuevos, ordénalos con Subir/Bajar y guarda. Para pedir datos o sumar cantidades, el hábito necesita una unidad (editable en su detalle). El incremento usa esa misma unidad: si registras litros, `0.25` suma un cuarto de litro. Una meta por ocurrencia se configura en el detalle del hábito.

En **Mi mañana**, marca las acciones realizadas; un dato configurado como obligatorio se pide después de marcar. Guardar permite dejar acciones pendientes y confirma la mañana para silenciar el aviso. Los valores obligatorios se validan también en el formulario completo y en la API. Los vínculos automáticos no marcan hábitos que requieren cantidades: registra su valor explícitamente. La cantidad del hábito no se convierte automáticamente en el peso del check-in. La configuración es actual, sin versiones históricas de sus controles; la frecuencia y las entradas mantienen el historial existente.

**Me despierto a las** guarda la hora y activa el mensaje de Telegram; usa la zona de Ajustes. Para apagarlo, usa Ajustes → Recordatorios. La rutina se edita con conexión; una mañana ya cargada conserva el borrador y la cola offline existentes. Ante conflicto, recarga la configuración guardada antes de editar de nuevo. No hay cambio de modos ni exportación de plantillas personales en esta primera versión.

## Actualizar Dane
Si aparece **Hay una nueva versión disponible**, pulsa **Actualizar**. Verás **Actualizando…** mientras se activa y la app se recargará conservando el borrador del dispositivo. **Después** oculta el aviso sin solicitar activación ni recargar la página. Si tarda demasiado o aparece un error, puedes reintentar; no necesitas borrar los datos del navegador.

## Elegir qué ver en Inicio

Abre Inicio → **Mi configuración** → **Mi inicio**. Desmarca lo que no uses y pulsa **Guardar mi inicio**. Vuelve a Inicio para verlo. Para recuperar una sección, actívala desde el mismo botón. Estos cambios pertenecen a tu cuenta, se mantienen al recargar y en otros dispositivos; no cambian la configuración de otra persona. Puedes configurar módulos, rutina y recordatorios en esta misma página.

## Usar Inicio Salvia

La app instalada abre **Inicio**. Allí ves lo importante de hoy, agenda, rutina, objetivos y peso de tu cuenta. **Mi mañana** refleja los hábitos seleccionados en **Configurar mi mañana**, sus cantidades y lo que ya registraste. Usa **Abrir mi mañana** para completar acciones o corregir cantidades con el mismo formulario del teléfono. Guardar un registro en móvil o en Telegram lo deja disponible en la web; si ya tenías Inicio abierto, se refresca al recuperar foco o en el siguiente refresco visible (hasta un minuto). Un borrador pendiente sigue señalado hasta sincronizarlo.

En escritorio, **Mi configuración** abre las secciones visibles de tu cuenta. Guarda con **Guardar mi inicio**; el mismo ajuste se aplica en tus dispositivos. **Ver todos los ajustes** abre región, módulos, recordatorios, metas e integraciones. En móvil puedes abrir los mismos ajustes desde Inicio. Tu nombre identifica tu cuenta; no hay que activar una configuración personal predefinida.

El icono de panel pliega el sidebar sin perder accesos. La selección acompaña el enlace activo. El logo gira suavemente; activa «reducir movimiento» en el sistema si prefieres verlo estático. El tema oscuro respeta el esquema del sistema o el de Telegram en la Mini App.

### Elegir tema
Abre «Mi configuración» y cambia Apariencia a Claro, Oscuro o Sistema / Telegram. El cambio es inmediato, no requiere guardar el formulario de Inicio y se recuerda en el dispositivo actual.

El selector de apariencia también está visible directamente en la cabecera de Inicio, tanto en móvil como en escritorio.
