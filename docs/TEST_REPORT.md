# Reporte de pruebas

## Botón Actualizar de la PWA — 07/12/2026
Reproducción con worker real: `pnpm -C apps/web exec playwright test e2e/pwa-update.spec.ts --project=movil`. Antes del cambio, la primera sesión sin controlador mantenía la marca de página antigua después de pulsar Actualizar (1 fallo: se esperaba recarga). Una sesión ya controlada sí recargaba. La solución observa `activated` y recarga explícitamente, con límite de espera y error recuperable.

Validación local: Biome, TypeScript y build aprobados; **149 pruebas unitarias aprobadas**, 1 omitida de contrato en vivo. Pruebas PWA reales cubren primera sesión, sesión controlada, conservación de borrador y Después sin recarga. Suite E2E completa: **22 pruebas aprobadas** en móvil y escritorio, incluidas 6 de actualización PWA con workers reales. No cambian API ni Rust; no se volvieron a ejecutar sus pruebas. Sin dependencias nuevas.

## Rutina configurable — 07/12/2026
Verificación local de la primera entrega, con `pnpm verify` y bases de pruebas; no valida producción ni sustituye tres mañanas de uso real.

- Rust: **225 pruebas aprobadas**, sin omitidas; incluye 3 casos de rutina (aislamiento de cuentas, copia de plantillas, reintentos, conflictos, cantidades obligatorias, conservación de milésimas y vínculos automáticos).
- Web: **144 pruebas aprobadas**, 1 omitida (contrato en vivo); se verifican controles, suma exacta y permanencia en pantalla ante guardado fallido.
- Formato, Clippy, contrato OpenAPI, Biome, TypeScript y build: aprobados.
- E2E completo: **16 pruebas aprobadas** en móvil y escritorio; backup/restore aprobado. Resultado final de `pnpm verify`: **VERIFY: OK**, todos los pasos con código 0.
- El contrato se compara con los archivos al iniciar la generación, permitiendo verificar cambios todavía sin commit. Se corrigieron cuatro ordenamientos equivalentes para Clippy y la expansión vacía de argumentos de restore en Bash 3.2; los archivos temporales de la prueba de respaldos viven en `.data/backup-tests`.
- Capturas E2E de la mañana: se generan en `apps/web/test-results/screens/*_rutina_manana.png` (no versionadas).
- Sin dependencias nuevas. Pendiente: validación de horarios reales de Telegram y prueba de uso durante tres días; el valor del hábito aún no alimenta automáticamente métricas de peso.

## Verificación histórica de la base

Fecha: 2026-11-12 · Máquina: macOS 13 (arm64), Rust 1.94.1, Node 24.14, pnpm 12.18, PostgreSQL 17 nativo,
Google Chrome 157 (Playwright 1.65 no trae Chromium para macOS 13; se usa `channel: "chrome"`).
Comando: `pnpm verify` → tabla de pasos con código de salida (logs en `.data/verify/`).

## Resultado de `pnpm verify`
| Paso | Resultado | Detalle |
|---|---|---|
| rust fmt | ✅ aprobado | `cargo fmt --all -- --check` |
| rust clippy | ✅ aprobado | `--workspace --all-targets -D warnings` |
| rust tests | ✅ aprobado | **215 pruebas, 0 fallos** (PostgreSQL real, una BD efímera por prueba) |
| contrato OpenAPI | ✅ aprobado | 160 rutas; sin schemas ni `operationId` duplicados; cliente TS al día |
| web biome | ✅ aprobado | 141 archivos |
| web typecheck | ✅ aprobado | TypeScript 7 estricto |
| web unit tests | ✅ aprobado | **137 aprobadas**, 1 omitida (contrato en vivo, requiere `DANE_LIVE_API`) |
| web build | ✅ aprobado | un solo build Mini App/web/PWA; SW con 90 entradas precacheadas, sin `/api` |
| web e2e (Playwright) | ✅ aprobado | **14 pruebas** en móvil (Pixel 7) y escritorio (1280×800) |
| backup/restore | ✅ aprobado | respaldo y restauración en BD temporal con verificación de datos |

## Rust por suite
| Suite | Pruebas | Cubre (requisito §11) |
|---|---|---|
| `domain` (unitarias) | 79 | semanas ISO W53/W01, DST hueco/ambiguo, 23 h, medianoche, cambio de zona; días 29–31/último/penúltimo; dinero exacto y FX; cumplimiento con día abierto, sin registro, no aplica, N/semana, pausas, cambio de frecuencia, rachas, ritmo y proyección solo acumulativa; recordatorios por fecha local; parser del vault (frontmatter, tablas con pipes escapados, mojibake); finanzas |
| `server` (unitarias) | 23 | initData (firma, antigüedad, alterado), cifrado AES-GCM, redirect seguro, config (dev-login imposible en producción) |
| `auth_isolation` | 9 | Mini App válida/vencida/firma ajena/fuera de allowlist; sesión revocada; CSRF; **acceso cruzado entre dos usuarios rechazado**; renombrar conserva ID; 409 por versión; Idempotency-Key |
| `auth_oidc` | 5 | OIDC con IdP simulado RS256/JWKS/PKCE: flujo válido, **misma identidad que la Mini App** (`sub`≠`id`), nonce/aud/iss/exp/firma/claim inválidos, state de un uso, allowlist, open redirect, rate limit |
| `core_goals_habits` | 9 | acción enlazada a dos objetivos aporta una vez a cada uno; libros vs minutos sin mezclar unidades; denominadores; 4/semana; pausas; aislamiento |
| `core_checkins` | 6 | guardado parcial; 409 entre dispositivos; **check-in repetido con Idempotency-Key sin duplicar**; vínculos explícitos peso/reflexión; devocional |
| `core_dashboard_weekly` | 3 | fallas devocionales vs máximo, peso sin interpolar, comparaciones mismo tramo/completo, resumen semanal |
| `finance_flows` | 12 | dinero exacto; lote idempotente por elemento; **compra con tarjeta + pago + transferencia sin doble conteo**; conciliación del mismo día y retroactivos; semántica legacy; FX; préstamo familiar; deuda saldada → hito; recurrentes 29–31 concurrentes; confirmar sin duplicar; sugerencia de tarjeta; presupuestos/rubros |
| `modules_tasks` | 6 | arrastre conserva ID; recurrentes feb bisiesto/no bisiesto, catch-up y concurrencia; ClickUp no se modifica |
| `modules_people_inbox` | 3 | alias sin acentos, cumpleaños 29-feb, sugerencias no crean personas; Inbox no mueve sin confirmar |
| `modules_knowledge` | 6 | búsqueda sin acentos aislada; enlaces ajenos rechazados; backlinks; favoritos; archivados |
| `modules_content_dev_school` | 5 | hooks ≤10, URLs peligrosas rechazadas, ADR numeración concurrente y reemplazo, devlog importado |
| `telegram_flow` | 16 | update duplicado/pendiente nunca perdido; efectos y respuesta en la misma transacción con rollback; **dos workers sin compartir job**; lease vencido; **ack obsoleto 409**; ack idempotente; **429**; bloqueo permanente; recordatorio local 21:00; cancelado si check-in cerrado; **sin avalancha tras caída**; cambio de zona; pausa |
| `integrations_google` | 4 | OAuth PKCE, calendarios, festivos excluidos, resync sin duplicar, Gmail sin automáticos, 401 → error |
| `integrations_clickup` | 3 | solo la vista, orden fáciles/resto/need info, cerradas, sin escritura |
| `integrations_captures` | 5 | salida LLM inválida rechazada, inyección de prompt sin efecto, preguntas de campos ambiguos, aplicar idempotente, modo manual |
| `integrations_import` | 3 | **importación idempotente**, plantillas/ejemplos ignorados, conflictos, **ZIP peligroso rechazado**, **export → reimport conserva vínculos** sin secretos |
| `hooks_contract` | 3 | vínculo acción→hábito de una sola ocurrencia; aporte único por fuente; FK de dueño |
| `demo_data` | 2 | demo aislado del usuario real; 404 si `DEMO_ENABLED=false` |
| `e2e_flow` | 1 | **crear meta → /start → recordatorio 21:00 con fecha → check-in (reintento offline) → mismo progreso en dashboard → recordatorio cancelado** |
| `telegram-bot` (unit + `bot.rs` + `e2e_server`) | 4 + 5 + 1 | polling no avanza offset sin aceptación; webhook con secreto, 503 si el server no confirma; envío/429/ack; server y bot reales por HTTP con Telegram simulado |
| `contracts`, `persistence` | 1 + 1 | serialización, backoff |

## Web
* **Vitest (137):** cola offline (orden, reintento con la misma clave, 409, sin red), particionado por usuario y limpieza al
  salir, middleware de API (Bearer/CSRF/Idempotency), start_param, dinero sin floats, formularios de finanzas, merge
  parcial del check-in, estados de hábitos, Markdown seguro (sin HTML ni `javascript:`), componentes clave.
* **Playwright (14, Chrome real contra el server Rust real sirviendo el build):**
  | Prueba | Móvil | Escritorio |
  |---|---|---|
  | check-in: guardar, recargar, mismo dato en server y dashboard | ✅ | ✅ |
  | sin conexión: pendiente → **reabrir sin red con el borrador** → reconectar → guardado | ✅ | ✅ |
  | datos locales no se filtran entre usuarios | ✅ | ✅ |
  | Mini App: initData firmado → Bearer en memoria, sin cookies ni tokens en storage, fecha objetivo | ✅ | ✅ |
  | Mini App: initData alterado no inicia sesión | ✅ | ✅ |
  | **revisión responsive de 29 pantallas**: sin errores, sin "pendiente", sin scroll horizontal (capturas en `apps/web/test-results/screens/`) | ✅ | ✅ |
  | espacio demo poblado y aislado en 12 módulos | ✅ | ✅ |

## Actualización 2026-11-23 (Railway, rediseño y asistente diario)
* Rust: pruebas nuevas del asistente (`telegram_flow.rs`: menú por saludo, resumen de la mañana, mañana omitida si
  ya hay check-in, aviso de evento; `scheduler.rs`: texto de la mañana; `reminders.rs`: tipo `Morning`). Las llaves
  RSA de `auth_oidc.rs` ya no viven solo en una máquina: `scripts/gen-test-keys.mjs` las genera (lo llama
  `pnpm verify`). Hasta este cambio CI fallaba al compilar `auth_oidc` porque esos archivos no estaban en el repo.
* Web: 140 pruebas unitarias pasan (incluye `home.test.ts`: saludo por zona horaria, racha, resumen del día).
* Verificado en producción: login web OIDC, Mini App, `/start` y menú, check-in guiado de la mañana (energía, peso,
  marcar como hecho) e interruptores de hábitos en Inicio.
* Animación de Inicio medida con `requestAnimationFrame` (9.5 s de ciclo): mediana 5.6 ms por cuadro, p99 11.2 ms,
  0 cuadros > 50 ms.

## Bugs encontrados por las pruebas y corregidos
* Limpieza de flujos OIDC con `now()` de la BD en vez del reloj de la app (borraba el flujo recién creado).
* Schemas OpenAPI homónimos y `operationId` duplicados que tipaban mal el cliente (ahora `pnpm verify` lo impide).
* La PWA no abría sin red (fallaba `/me`): ahora abre con el último usuario del dispositivo, usa la última vista del
  día guardada en su IndexedDB y revalida al reconectar.
* Rubros de presupuesto perdían el vínculo con gastos al editarse (IDs nuevos) — agente de finanzas.
* Orden de la cola offline con dos operaciones en el mismo milisegundo — agente web.
* Hoy mostraba "Borrador" aunque hubiera conflicto/error — agente web.
* Login OIDC en producción fallaba con "Failed to parse server response": Telegram envía el JWKS con gzip (D-035).
* Tirones en Inicio al reiniciar la animación y por `backdrop-filter` sobre el fondo animado (D-037).

## No ejecutado / requiere cuentas o dispositivos reales (ver `USER_SETUP.md`)
| Prueba | Motivo |
|---|---|
| Webhook y 429/403 reales | producción usa polling; el bot real (comandos, menú, recordatorios) sí se verificó en Railway |
| PWA instalada en iOS/Android | requiere dispositivo; se probó SW/offline en Chrome de escritorio y emulación móvil |
| Google, Gmail, ClickUp, Anthropic reales | requieren tus cuentas; probados con servidores HTTP simulados (wiremock) |
| Compose / Caddy (VPS) | No probado. Las imágenes de producción sí se construyen en Railway (`Dockerfile.railway`, `Dockerfile.railway.bot`); CI corre `pnpm verify`, no construye imágenes |
| WebKit/Firefox | Playwright 1.65 en macOS 13 solo con Chrome del sistema |

## Inicio personalizable — 08/12/2026

- TypeScript, Biome y compilación web: correctos.
- Pruebas unitarias web: 149 correctas, 1 omitida (contrato externo).
- E2E específico `home-settings.spec.ts`: 2 correctos, móvil y escritorio. Comprueba acceso desde Inicio, persistencia al recargar, aislamiento entre cuentas, restauración de secciones y ausencia de desbordamiento horizontal en ajustes.
- Sin cambios de API ni de backend; no se repiten pruebas Rust para este cambio de interfaz.

- Suite E2E completa tras el cambio: 24 pruebas correctas (móvil y escritorio), incluyendo actualización PWA, rutina y recorrido de pantallas.

## Prototipo Salvia — 08/12/2026

Biome, TypeScript y build web correctos. Comprobación manual en el navegador colaborativo: variante clara/oscura, casilla de rutina, estado de enfoque y ajustes de ejemplo que ocultan objetivo y muestran peso. Sin desbordamiento horizontal a 390 px; distribución de una columna en móvil. Se comprobó la presencia de la regla CSS de movimiento reducido. Datos ficticios sin sesión ni API; no se agregan pruebas automatizadas para este prototipo descartable ni se publica.


### Interacciones líquidas de Salvia
Biome, TypeScript y build correctos. Navegador: tres círculos junto a la marca, diálogo modal con desenfoque y foco en cerrar, Escape cierra, selección Agenda desplaza el indicador con transición CSS de 0.09 s, botón de plegado funcional. La refracción óptica y los FPS no se validan: se trata de una aproximación CSS sin nueva dependencia.

## Superficie líquida compartida — 08/12/2026

- TypeScript, Biome y build correctos. Pruebas web: 152 correctas y 1 omitida de contrato externo.
- Tres pruebas del campo de ondas: propagación fuera del impulso, amortiguación hasta reposo y contorno estable sin valores no finitos.
- Navegador colaborativo, recarga completa del prototipo: ondas visibles en el canvas del botón de configuración; panel modal con 3006 píxeles iluminados durante el impulso y 0 al reposar. El título permanece intacto; foco inicial en Cerrar configuración.
- Se mantiene la salida a superficie estática con movimiento reducido. No se verifica refracción del DOM, FPS ni rendimiento en dispositivos reales. No se ejecuta E2E completo: solo cambia el prototipo local y una capa decorativa aún no usada en producción.

## Iteración de vidrio elástico — 08/12/2026

La exploración de ondas anterior se descartó; su simulador y las tres pruebas específicas se retiraron junto con ese enfoque. La versión actual no monta canvas. Solo Mi configuración activa la membrana.

Validación: Biome, TypeScript y compilación correctos. Navegador: exactamente un control elástico y cero canvas; el panel termina alineado al borde derecho del botón con 12 px de separación y dentro de la ventana; foco inicial en cerrar. Escape completa la animación de cierre y devuelve el foco a Mi configuración. Desplazamiento acotado a 2 px horizontal y 1.3 px vertical, sin transformar el texto. No se añaden pruebas automatizadas para esta iteración descartable ni se publica. Falta valoración subjetiva de movimiento y pruebas físicas en móvil.


## Sidebar y logo suave — 08/12/2026

Biome, TypeScript y build correctos. Navegador: 7 controles elásticos, ningún canvas; el contorno del logo se deforma ~3.187 unidades cerca del cursor mientras el punto opuesto conserva su posición (0 de desplazamiento) y el SVG mantiene `transform: none`. Al plegar, la marca permanece visible a 51 px y el nombre se oculta. Sin desbordamiento horizontal en la ventana inspeccionada. Prototipo descartable; no se agregan pruebas automatizadas ni se publica.

## Waterline en Salvia — 08/12/2026

- Biome, TypeScript y build correctos. Pruebas unitarias web: 149 correctas, 1 omitida de contrato externo.
- Navegador: contexto WebGL activo y `getError()=0`; selección de Notas; modo compacto; flecha abajo desde Agenda selecciona/enfoca Objetivos.
- Iconos de cerrar configuración y plegar: diferencia entre centros X/Y igual a 0 px. Apertura observada: 440 ms. Ningún control elástico montado.
- Pérdida de contexto simulada mediante evento: activa gota CSS, conserva selección y navegación. No se mide refracción óptica, FPS ni consumo GPU; pendiente prueba en dispositivos reales. Cambia solo el prototipo local; no se vuelve a correr E2E de producción ni se publica.


## Integración Salvia con datos reales — 08/12/2026

- Verificación integrada: Rust (formato, Clippy y pruebas), contrato OpenAPI, Biome, TypeScript, compilación y restauración de respaldo correctos. Pruebas web: 154 correctas y 1 omitida de contrato externo.
- Se añadieron pruebas de Inicio con datos reales, aislamiento de preferencias, edición de visibilidad, navegación, tema y safe areas de Telegram y lectura de la rutina desde otro navegador de la misma cuenta.
- El posicionamiento del diálogo utiliza medidas de layout, independientes de la escala animada de apertura.
- La primera suite E2E tuvo cinco fallos; se repitió la validación. Resultado final: 28 E2E correctos en móvil y escritorio (1.9 min), sobre el build final. Se revisó también la captura de Ajustes en escritorio. No se midieron FPS ni se probó en dispositivos físicos. Sin publicación.

## Selector de apariencia — 08/12/2026

TypeScript, Biome, compilación y diff correctos. Pruebas web: 156 correctas y 1 omitida. Se verifica persistencia del modo claro, prioridad sobre Telegram oscuro, cambio inmediato a oscuro y retorno al esquema del entorno. Cuatro E2E de Salvia correctos en móvil y escritorio, incluyendo cambio de tema desde Inicio y persistencia tras recarga. No se repite la suite E2E completa para este ajuste.
