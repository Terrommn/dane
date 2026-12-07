# Plan Dane v2: de "sistema bonito" a "sistema que sí uso"

> Creado el 07/12/2026 a partir de la primera sesión en la que el dueño de Dane analizó **cómo lo usaría de verdad**.
> Es el norte para las próximas sesiones: cada cambio grande debería poder señalar una fila de este documento.
> Nada de esto está construido todavía, salvo lo marcado ✅.

## 1. El problema, en una frase
Dane tiene casi todo (hábitos, objetivos, tareas, finanzas, recordatorios, Telegram), pero **no se siente bien al
usarlo**: hay demasiadas pantallas, no queda claro para qué sirve cada una, el dashboard no ayuda a organizarse y el
día a día pide datos que no importan (como la energía). Un sistema perfecto que no se usa no sirve.

## 2. Principios (sirven para decidir cualquier duda futura)
1. **Uso antes que perfección.** Si una función no se usaría a diario o semanalmente, se oculta o se quita.
2. **El día es una lista de casillas.** Marcar debe tomar un toque. Las preguntas solo aparecen si hacen falta
   (marcaste "me pesé" → ¿cuánto?).
3. **Todo apunta a un objetivo.** Un hábito existe porque acerca a una meta del mes; si no, es "disfrute" y no presiona.
4. **El aprendizaje no se fuerza.** Leer y aprender son cosas que disfrutas: se registran, no se exigen ni rompen rachas.
5. **Dane avisa, tú no tienes que acordarte.** Recordatorios a la hora correcta y solo si no lo hiciste.
6. **Cada pantalla se explica sola.** Una línea de "para qué sirve" en cada sección y una guía general, porque hasta el
   creador olvida para qué hizo cada cosa.
7. **Un solo lugar.** Mejor una app (Dane) con módulos que se prenden y apagan que varias apps separadas.
8. **Dane es el motor; tu rutina es configuración.** Ver sección 2.1.

### 2.1 Motor de Dane vs. configuración personal
Todo lo concreto de este plan (tu lista de la mañana, el vaso de agua, la creatina, la hora de despertar, tus metas)
es **configuración personal**: datos que el usuario crea y edita desde la app, guardados por usuario
(`habits`, `goals`, `user_settings`). **Nunca** se escribe en el código.

Dane solo gana **capacidades genéricas** que cualquier usuario podría usar con su propia configuración:
* "un hábito puede pedir un dato al marcarlo (obligatorio u opcional)", no "pedir el peso";
* "un hábito puede sumar cantidades con botones rápidos", no "contar vasos de agua";
* "un recordatorio puede dispararse si a cierta hora no marcaste un hábito", no "recordar el ejercicio";
* "rutinas agrupan hábitos en un momento del día", no "la rutina de la mañana de X".

Por qué: el repo no lleva datos personales (`CLAUDE.md` §2), otro usuario debe poder usar Dane sin heredar tu rutina,
y cambiar tu rutina no debería requerir un deploy. Prueba rápida para cada cambio: *¿esto sirve igual si otra persona
lo configura con otros hábitos?* Si no, es configuración, no código.

Cómo se carga tu configuración: desde la app (pantallas de hábitos/rutinas/recordatorios) o con una importación
inicial (un archivo de configuración fuera del repo o el importador del vault). Hoy no existe ningún "perfil" o
preset personal en el código: se revisó el 07/12/2026 y lo personal vive solo en la base de datos.

### 2.2 Varias personas, cada una con su configuración
Dane ya es multiusuario: cada persona entra con **su** Telegram (su ID va en `ALLOWED_TELEGRAM_IDS`, ver
`docs/DEPLOY.md`) y ve solo sus datos y ajustes (`user_settings`, incluido qué módulos tiene prendidos). Por eso la
sección 2.1 importa: si tu rutina estuviera en el código, la otra persona la heredaría.

Lo que falta para que "Dane se comporte distinto según la configuración":
* Que **todo** lo que cambia el comportamiento sea un ajuste por usuario: módulos visibles, rutinas, recordatorios,
  hora de despertar, textos del asistente (tono, qué pregunta) y vistas de inicio.
* Un **punto de partida** para alguien nuevo: elegir una plantilla al entrar (por ejemplo "Mínima" o "Completa") en
  vez de empezar con todos los módulos prendidos. Se puede exportar una configuración como plantilla (sin datos
  personales) y aplicarla a otro usuario.
* Decidido el 07/12/2026: primero **plantillas iniciales independientes por cuenta**, editables después de copiarlas.
  No se construye un selector de modos dentro de una cuenta en esta entrega.

## 3. Registro de cambios: cómo es hoy → cómo será → por qué

En cada fila, "Pasará a ser así" describe **tu** uso; lo que se programa es la capacidad genérica (sección 2.1).

| # | Área | Hoy funciona así | Pasará a ser así | Por qué | Se fusiona con |
|---|---|---|---|---|---|
| R1 | Check-in de la mañana | ✅ Ya no pregunta energía (PR #4). Pide peso, gasto planeado y resumen, una pregunta por pantalla | **Rutina de la mañana**: un solo mensaje/pantalla con casillas (despertar, agua, pesarme, tender la cama, baño, estiramientos, creatina, ejercicio…) y preguntas de seguimiento solo de lo marcado | Así es como realmente empiezas el día; hoy el check-in y los hábitos están separados | Check-in guiado + hábitos del día |
| R2 | Peso | Campo suelto del check-in | Hábito "Pesarme" con **dato obligatorio** (kg) al marcarlo; alimenta la meta de "subir/bajar X" | Si lo marcas sin número, el dato no sirve | Check-in (peso) + objetivo de peso |
| R3 | Agua | No existe como tal | Hábito con cantidad: tocas "+1 vaso" / "+1 botella" y Dane suma litros del día contra tu meta | Medir sin pensar; ver litros reales | Hábitos con `unidad` y `meta` (ya existen en la BD) |
| R4 | Hora de despertar | El mensaje de la mañana sale a una hora fija (07:00 por defecto) en Ajustes | **"Me despierto a las…"** visible y fácil de cambiar (incluso desde Telegram); el mensaje de la mañana sale a esa hora | Tu día empieza cuando te despiertas, no a una hora genérica | Ajustes → Recordatorios |
| R5 | Recordatorios | Mañana, cierre del día y aviso N min antes de eventos | **Recordatorios programables**: "a las 13:00 recuérdame creatina", "si a las 18:00 no marqué ejercicio, avísame", sugerencias en distintos momentos del día | Lo que no se recuerda no se hace; avisar solo si falta evita ruido | Asistente diario de Telegram (D-036) |
| R6 | Objetivos | Objetivos de mes y semana por separado de los hábitos; crearlos es confuso ("¿qué pongo dónde?") | **Objetivo → acciones diarias**: creas la meta del mes ("bajar 2 kg", "tomar 2 L de agua diario", "estirar 15 min") y Dane te ayuda a partirla en hábitos diarios, con ejemplos | Las metas solo avanzan con acciones pequeñas de cada día | Objetivos + Hábitos (la BD ya liga `habits.goal_id`) |
| R7 | Aprendizaje / lecturas | Lecturas, escuela, contenido como módulos | Sección **"Disfrutar"**: casillas opcionales (leer, aprender) sin obligación ni castigo en la racha | Lo que disfrutas no debe sentirse como tarea | Lecturas + hábitos opcionales |
| R8 | Inicio | Dashboard con tarjetas, métricas y fondo animado | **Hoy + Inbox**: arriba las casillas del día, abajo lo que está pendiente de ordenar. Sin dashboard | El dashboard no ayudaba a organizarse; el inbox sí dice "qué sigue" | Inicio + Inbox (las métricas viven en Historial) |
| R9 | Vistas de tiempo | Objetivos mes/semana, dashboard, revisión semanal en sitios distintos | Tres vistas claras: **Mes** (metas y avance), **Semana** (plan y revisión), **Historial** (lo que ya pasó, gráficas) | Menos pantallas, cada una con un propósito | Objetivos + Revisión semanal + Dashboard |
| R10 | Calendario | Integración con Google de **solo lectura**, sin credenciales en producción | **Google Calendar es el centro**: ahí pones recordatorios/eventos; Apple Calendar lo muestra (cuenta de Google en el iPhone, sin código); Dane los lee para el mensaje de la mañana y los avisos | Un solo lugar para el tiempo; Apple y Dane lo reflejan | Agenda + recordatorios |
| R11 | Finanzas | Módulo completo (cuentas, movimientos, presupuestos) que casi no se usa; hay además un dashboard de finanzas aparte en Railway | Registrar gastos fácil (Telegram/audio), presupuesto del mes visible, y quizá conexión con el banco por API | Saber cuánto gastas sin capturar a mano | Finanzas de Dane + dashboard aparte + bot de gastos por audio |
| R12 | Menú "Sistema" y módulos | 8 pantallas técnicas en Sistema; muchos módulos (contenido, swipe, escuela, dev, dibujos) | Explicación por sección y guía general; los módulos que no uses se **apagan** (ya existe el interruptor) | Menos ruido = menos confusión | Ajustes → módulos |

## 4. Plan por fases (cada fase termina con algo usable)

### Fase 0 — Decidir (15–20 min, sin código)
Responder las preguntas de la sección 5. Sin esas respuestas, las fases 1 y 3 se construirían a ciegas.

### Fase 1 — Rutina de la mañana (R1, R2, R3, R4)

Primera entrega local: rutina por cuenta, plantillas iniciales copiadas una sola vez (sin modos), orden editable, casillas, datos obligatorios, suma rápida y hora matinal. Reutiliza hábitos y su historial. Pendientes: vínculo del valor con métricas de peso, varias equivalencias por contador y validación durante tres mañanas reales.
1. Motor: rutinas (grupo de hábitos por momento del día), hábitos que piden dato al marcarse y hábitos con suma
   rápida (+1). Configuración: tu lista de la mañana (peso: kg obligatorio; agua: vasos).
2. Pantalla "Mañana" = casillas + preguntas de seguimiento; el mensaje de Telegram abre esa pantalla.
3. Agua con botón "+1" y total en litros.
4. "Me despierto a las…" editable en un toque; el mensaje sale a esa hora.
* **Listo cuando:** completas tu mañana real en < 1 minuto desde el teléfono durante 3 días seguidos.

### Fase 2 — Recordatorios programables (R5)
1. Recordatorio por hábito: hora fija ("creatina 13:00").
2. Recordatorio condicional: "si a las HH no marqué X, avísame" (ejercicio).
3. Lista de recordatorios en un solo lugar para verlos y editarlos.
* **Listo cuando:** recibes el aviso de ejercicio solo los días que no lo marcaste.

### Fase 3 — Objetivos que bajan a acciones (R6, R7, R9)
1. Prototipo (sin tocar la app) del flujo "crear meta del mes → partirla en hábitos diarios", con ejemplos reales.
2. Construir el flujo elegido; cada hábito muestra a qué meta aporta.
3. Sección "Disfrutar" sin obligación.
4. Vistas Mes / Semana / Historial.
* **Listo cuando:** creas tus metas del próximo mes sin preguntarte "¿dónde va esto?".

### Fase 4 — Inicio = Hoy + Inbox y explicaciones (R8, R12)
1. Quitar el dashboard; Inicio muestra las casillas de hoy y el inbox.
2. "Para qué sirve" en cada sección + página de guía.
3. Apagar módulos que no usas.
* **Listo cuando:** abres Dane y sabes qué hacer sin pensar.

### Fase 5 — Calendario (R10)
1. Agregar tu cuenta de Google al Calendario de Apple (lo haces tú en el iPhone).
2. Crear las llaves de Google y ponerlas en Railway (lo haces tú; `docs/USER_SETUP.md` §6).
3. Verificar que los eventos de hoy salen en el mensaje de la mañana y en los avisos.
* **Listo cuando:** un recordatorio que pones en Google Calendar te llega por Telegram.

### Fase 6 — Finanzas (R11)
1. Decidir: ¿Dane absorbe el dashboard de finanzas que está aparte, o conviven?
2. Mapear campos del banco/API → `transactions` **antes** de escribir código.
3. Registro rápido de gastos y presupuesto del mes visible.
* **Listo cuando:** sabes cuánto llevas gastado este mes sin abrir otra app.

## 5. Preguntas abiertas (responder en la Fase 0)
1. **Tu lista de la mañana exacta**, en orden. ¿Cuáles son diarias y cuáles solo algunos días (ejercicio)?
2. **Agua:** ¿cuánto mide tu vaso y tu botella? ¿Cuál es tu meta diaria en litros?
3. **Metas de este mes:** escribe 2–4 tal como las dirías ("bajar 2 kg", "estirar 15 min diario"). Sirven de ejemplo
   para el prototipo de la Fase 3.
4. **Recordatorios:** ¿qué quieres que Dane te recuerde y a qué hora? (creatina, ejercicio, agua…)
5. **Calendario:** ¿Dane solo lee Google Calendar o también debe **crear** recordatorios ahí (por ejemplo, desde
   Telegram)? Crear requiere permisos extra de Google.
6. **Finanzas:** ¿qué API mencionaste para el banco? (¿Belvo? ¿Plaid?) ¿Y el dashboard de Railway se integra o se
   retira?
7. **Otra persona:** decidido: plantillas iniciales por cuenta, sin selector de modos. Los módulos y la rutina concretos los configura cada persona.
8. **Módulos:** ¿cuáles usas de verdad? (personas, devocionales, lecturas, contenido, swipe, escuela, dev, notas,
   dibujos). Los demás se apagan.

## 6. Cómo retomarlo
Abre una sesión nueva en Dane y di: *"Sigamos con `docs/PLAN_DANE_V2.md`, Fase 0"*. Responde las preguntas de la
sección 5 y de ahí sale la primera rama. Una fase = una o varias ramas/PRs; cada merge a `main` publica en producción.
