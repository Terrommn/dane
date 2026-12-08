import { useEffect, useState } from "react";
import { Link } from "react-router";
import { ErrorState, LoadingState } from "../../components/ui/States";
import { useToast } from "../../components/ui/Toast";
import type { Schemas } from "../../lib/api";
import { ApiError } from "../../lib/errors";
import { formatLongDate, todayIso } from "../../lib/format";
import { useSyncQueue } from "../../lib/offline/hooks";
import { useAuth } from "../auth/AuthProvider";
import { useDashboard } from "../dashboard/DashboardPage";
import { asProgress, describeProgress } from "../goals/goalsApi";
import { asToday, useHabitMutations } from "../habits/habitsApi";
import { type HomeSection, homeVisible } from "../settings/homePreferences";
import { ThemeSelector } from "../settings/ThemeSelector";
import { formatNumber } from "../today/numbers";
import { useDayView } from "../today/TodayPage";
import "./home-salvia.css";

type Dashboard = Schemas["Dashboard"];
type DayView = Schemas["DayView"];
type HabitDay = Schemas["HabitDay"];

/** Hora local del usuario (no la del navegador): el saludo y el check-in sugerido dependen de su zona. */
export function localHour(tz: string, now: Date = new Date()): number {
  return Number(
    new Intl.DateTimeFormat("en-US", { hour: "numeric", hourCycle: "h23", timeZone: tz }).format(now),
  );
}

export function greeting(hour: number): string {
  if (hour < 12) return "Buenos días";
  if (hour < 19) return "Buenas tardes";
  return "Buenas noches";
}

/** Días seguidos (sin contar hoy, que sigue abierto) con algún registro: hábitos hechos o energía anotada. */
export function recordStreak(days: Schemas["HeatDay"][], today: string): number {
  let n = 0;
  for (const d of [...days].filter((x) => x.date < today).sort((a, b) => b.date.localeCompare(a.date))) {
    if (d.done > 0 || (d.energy !== null && d.energy !== undefined)) n++;
    else break;
  }
  return n;
}

/** Hábitos que tocan hoy (los de los cuatro grupos, sin repetir). */
export function todaysHabits(view: DayView): HabitDay[] {
  const all = [...view.habits.fixed, ...view.habits.month, ...view.habits.week, ...view.habits.other];
  const seen = new Set<string>();
  return all.filter((h) => {
    if (seen.has(h.habit.id)) return false;
    seen.add(h.habit.id);
    return asToday(h.progress).shown !== false;
  });
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * El día en una frase ("Día 23 de «Volver a mi prime». Hoy tienes 3 hábitos, 2 tareas y Junta a las 11:00.").
 * Por qué una frase y no más tarjetas: el usuario quería que Inicio se sintiera menos "panel de control".
 */
export function dayBrief(opts: {
  goalTitle?: string;
  dayOfMonth: number;
  habits: number;
  tasks: number;
  nextEvent?: { title: string; time: string };
  events: number;
}): string {
  const lead = opts.goalTitle ? `Día ${opts.dayOfMonth} de «${opts.goalTitle}». ` : "";
  const bits = [
    opts.habits ? plural(opts.habits, "hábito", "hábitos") : null,
    opts.tasks ? plural(opts.tasks, "tarea", "tareas") : null,
    opts.nextEvent
      ? `${opts.nextEvent.title} a las ${opts.nextEvent.time}`
      : opts.events
        ? plural(opts.events, "evento", "eventos")
        : null,
  ].filter((b): b is string => !!b);
  if (!bits.length) return `${lead}Hoy no tienes nada agendado: buen día para avanzar en lo importante.`;
  const list = bits.length > 1 ? `${bits.slice(0, -1).join(", ")} y ${bits.at(-1)}` : bits[0];
  return `${lead}Hoy tienes ${list}.`;
}

const CARD = "salvia-card";

export function HomePage() {
  const { me } = useAuth();
  const tz = me?.settings.timezone ?? "America/Monterrey";
  const today = todayIso(tz);
  const dash = useDashboard(today, "same_span");
  const day = useDayView(today);
  const queue = useSyncQueue();
  const hour = localHour(tz);
  const first = me?.user.display_name?.trim().split(/\s+/)[0];
  const visible = (key: HomeSection) => homeVisible(me?.settings.modules, key);
  const { refetch: refreshDay } = day;
  const { refetch: refreshDashboard } = dash;
  // También refleja registros de Telegram mientras Inicio permanece abierto, sin consultar offline ni en segundo plano.
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (navigator.onLine && document.visibilityState === "visible") {
        void refreshDay();
        void refreshDashboard();
      }
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [refreshDay, refreshDashboard]);
  const unsynced = queue.items.some((item) => item.draftId === `checkin:${today}`);

  return (
    <div className={`home-salvia ${visible("home_background") ? "salvia-atmosphere" : ""}`}>
      <header className="home-salvia-topbar">
        <span>
          Mi espacio <span aria-hidden> / </span> Inicio
        </span>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <ThemeSelector compact />
          <Link className="salvia-pill" to="/ajustes#mi-inicio">
            Mi configuración
          </Link>
        </div>
      </header>
      <div className="salvia-welcome">
        <p className="salvia-eyebrow">{formatLongDate(today)}</p>
        <h1>
          {greeting(hour)}
          {first ? `, ${first}` : ""}.<br />
          Un paso a la vez.
        </h1>
        {visible("home_brief") && dash.data && day.data && (
          <Brief d={dash.data} view={day.data} today={today} tz={tz} />
        )}
        {visible("home_checkin") && day.data && <CheckinCta view={day.data} today={today} hour={hour} />}
      </div>
      {!queue.online && (
        <p role="status" className="salvia-notice">
          Sin conexión. Ves la última información disponible. Puedes guardar tu check-in desde Mi día.
        </p>
      )}
      {unsynced && (
        <p role="status" className="salvia-notice">
          Hay cambios de hoy pendientes de sincronizar.{" "}
          <Link to={`/hoy?date=${today}`}>Revisar en Mi día</Link>
        </p>
      )}
      {(queue.conflicts.length > 0 || queue.errors.length > 0) && (
        <p role="alert" className="salvia-notice">
          Hay registros que necesitan revisión antes de sincronizar.{" "}
          <Link to="/sincronizacion">Revisar sincronización</Link>
        </p>
      )}
      {(dash.isPending || day.isPending) && <LoadingState rows={4} label="Preparando tu día…" />}
      {dash.isError && <ErrorState error={dash.error} onRetry={() => dash.refetch()} />}
      {day.isError && <ErrorState error={day.error} onRetry={() => day.refetch()} />}
      {day.data && (
        <Body d={dash.data} view={day.data} today={today} tz={tz} readOnly={!queue.online || unsynced} />
      )}
      <footer className="salvia-footer">
        <span>Tu día no es una puntuación.</span>
        <Link className="salvia-pill" to="/captura/nueva">
          Capturar una idea <span aria-hidden>＋</span>
        </Link>
      </footer>
    </div>
  );
}

function Brief({ d, view, today, tz }: { d: Dashboard; view: DayView; today: string; tz: string }) {
  const goal = d.month_goals.find((g) => g.goal.status === "active")?.goal.title;
  const habits = todaysHabits(view).filter((h) => asToday(h.progress).required_today).length;
  const tasks = view.tasks_by_area.flatMap((a) => a.tasks).filter((t) => t.status !== "done").length;
  const now = Date.now();
  const timed = view.agenda.filter((e) => !e.all_day && e.starts_at);
  const next = timed.find((e) => e.starts_at && new Date(e.starts_at).getTime() > now);
  const text = dayBrief({
    goalTitle: goal,
    dayOfMonth: Number(today.slice(8, 10)),
    habits,
    tasks,
    events: view.agenda.length,
    nextEvent: next?.starts_at
      ? {
          title: next.title,
          time: new Intl.DateTimeFormat("es-MX", { hour: "2-digit", minute: "2-digit", timeZone: tz }).format(
            new Date(next.starts_at),
          ),
        }
      : undefined,
  });
  return <p className="salvia-brief">{text}</p>;
}

/** Botón principal: sugiere la parte del check-in según la hora y avisa si ya está hecha. */
function CheckinCta({ view, today, hour }: { view: DayView; today: string; hour: number }) {
  const morningDone = !!view.checkin?.morning_done_at;
  const eveningDone = !!view.checkin?.evening_done_at;
  const evening = hour >= 15 || morningDone;
  if (morningDone && eveningDone)
    return (
      <p className="mt-6 text-sm text-muted">
        Check-in de hoy completo ✓ <Link to={`/hoy?date=${today}`}>Ver</Link>
      </p>
    );
  return (
    <Link
      to={`/hoy?date=${today}&guiado=${evening ? "noche" : "manana"}`}
      className="salvia-primary salvia-checkin"
    >
      <span>{evening ? "Cerrar el día" : "Empezar el día"}</span>
      <span aria-hidden>→</span>
    </Link>
  );
}

function Body({
  d,
  view,
  today,
  tz,
  readOnly,
}: {
  d?: Dashboard;
  view: DayView;
  today: string;
  tz: string;
  readOnly: boolean;
}) {
  const { me } = useAuth();
  const visible = (key: HomeSection) => homeVisible(me?.settings.modules, key);
  const habits = todaysHabits(view);
  const required = habits.filter((h) => asToday(h.progress).required_today);
  const doneReq = required.filter((h) => h.entry?.status === "done").length;
  return (
    <div className="salvia-grid">
      {visible("home_priority") && <PriorityCard view={view} today={today} />}
      {visible("home_agenda") && <AgendaCard view={view} tz={tz} />}
      {visible("home_routine") && <RoutineCard view={view} today={today} />}
      {visible("home_goal") && d && <GoalGauge d={d} />}
      {visible("home_weight") && d && <WeightCard w={d.weight} />}
      {visible("home_habits") && (
        <Panel
          title="Hábitos de hoy"
          sub={required.length ? `${doneReq} de ${required.length} exigibles` : "Nada exigible hoy"}
          desktop
        >
          <Ring done={doneReq} total={required.length} />
        </Panel>
      )}
      {visible("home_streak") && d && (
        <Panel title="Racha" sub="Días seguidos con registro" desktop>
          <p className="salvia-number">
            {recordStreak(d.last_30_days, today)} <small>días</small>
          </p>
        </Panel>
      )}
      {visible("home_today") && (
        <div className="salvia-habits">
          <TodayGoals habits={habits} today={today} view={view} readOnly={readOnly} />
        </div>
      )}
      {visible("home_stats") && (
        <Link className="salvia-stats" to="/dashboard">
          Ver estadísticas completas →
        </Link>
      )}
    </div>
  );
}

/** Sin inventar una prioridad: presenta el primer pendiente en el orden que entrega Mi día. */
function PriorityCard({ view, today }: { view: DayView; today: string }) {
  const pending = view.tasks_by_area.flatMap((area) =>
    area.tasks.filter((task) => task.status !== "done").map((task) => ({ task, area: area.area_name })),
  );
  const next = pending[0];
  return (
    <section className="salvia-card salvia-priority" aria-labelledby="salvia-priority-title">
      <p className="salvia-eyebrow">Lo importante de hoy</p>
      <div className="salvia-orbit" aria-hidden>
        <span />
        <span />
        <span />
      </div>
      <p className="salvia-eyebrow salvia-next">Un siguiente paso</p>
      <h2 id="salvia-priority-title">{next?.task.title ?? "Espacio para lo importante."}</h2>
      <p className="salvia-muted">{next ? next.area : "No tienes tareas pendientes para hoy."}</p>
      <Link className="salvia-primary" to={`/tareas?date=${today}`}>
        {next ? "Empezar con esto" : "Planear mi día"}
        <span aria-hidden>↗</span>
      </Link>
      <p className="salvia-hint">
        {pending.length
          ? `${pending.length} ${pending.length === 1 ? "tarea pendiente" : "tareas pendientes"} · Una cosa a la vez`
          : "Puedes avanzar a tu ritmo."}
      </p>
    </section>
  );
}

function AgendaCard({ view, tz }: { view: DayView; tz: string }) {
  const events = [...view.agenda].sort(
    (a, b) => Number(b.all_day) - Number(a.all_day) || (a.starts_at ?? "").localeCompare(b.starts_at ?? ""),
  );
  const time = (value: string | null | undefined) =>
    value
      ? new Intl.DateTimeFormat("es-MX", { hour: "2-digit", minute: "2-digit", timeZone: tz }).format(
          new Date(value),
        )
      : "Sin hora";
  return (
    <section className="salvia-card" aria-labelledby="salvia-agenda-title">
      <div className="salvia-heading">
        <h2 id="salvia-agenda-title">Lo que viene</h2>
        <span className="salvia-counter">{plural(events.length, "evento", "eventos")}</span>
      </div>
      <p className="salvia-muted">Un poco de estructura, espacio entre medias.</p>
      {events.length === 0 ? (
        <p className="salvia-empty">Sin eventos para hoy.</p>
      ) : (
        <ul className="salvia-events">
          {events.slice(0, 4).map((event) => (
            <li key={event.id}>
              <time dateTime={event.starts_at ?? undefined}>
                {event.all_day ? "Todo el día" : time(event.starts_at)}
              </time>
              <div>
                <strong>{event.title}</strong>
                <p className="salvia-hint">
                  {event.source === "google" ? "Google Calendar" : "Agenda"}
                  {!event.all_day && event.ends_at ? ` · Hasta ${time(event.ends_at)}` : ""}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
      {events.length > 4 && <p className="salvia-hint">{events.length - 4} eventos más en tu agenda</p>}
      <Link className="salvia-text-link" to="/agenda">
        Ver mi agenda <span aria-hidden>→</span>
      </Link>
    </section>
  );
}

function RoutineCard({ view, today }: { view: DayView; today: string }) {
  const routine = view.morning_routine;
  const habits = todaysHabits(view);
  const items = (routine?.items ?? []).flatMap((item) => {
    const habit = habits.find((h) => h.habit.id === item.habit_id);
    return habit ? [habit] : [];
  });
  const done = items.filter((h) => h.entry?.status === "done").length;
  return (
    <section className="salvia-card" aria-labelledby="salvia-routine-title">
      <div className="salvia-heading">
        <h2 id="salvia-routine-title">{routine?.name ?? "Mi mañana"}</h2>
        <span className="salvia-counter">
          {done} de {items.length}
        </span>
      </div>
      <p className="salvia-muted">Pequeñas cosas que hacen bien.</p>
      {items.length ? (
        <ul className="salvia-routine">
          {items.map((h) => (
            <li key={h.habit.id}>
              <span className="salvia-check" aria-hidden>
                {h.entry?.status === "done" ? "✓" : ""}
              </span>
              <div>
                <span className={h.entry?.status === "done" ? "salvia-done" : ""}>{h.habit.name}</span>
                <p className="salvia-hint">{habitValue(h)}</p>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="salvia-empty">
          {routine?.version ? "No hay hábitos de esta rutina para hoy." : "Prepara una rutina a tu medida."}
        </p>
      )}
      {view.checkin?.morning_done_at && <p className="salvia-hint">Check-in de mañana guardado.</p>}
      <Link
        className="salvia-text-link"
        to={routine?.version ? `/hoy?date=${today}&guiado=manana` : "/rutina"}
      >
        {routine?.version ? "Abrir mi mañana" : "Preparar mi rutina"} <span aria-hidden>→</span>
      </Link>
    </section>
  );
}

function habitValue(h: HabitDay): string {
  const status = h.entry?.status;
  const label =
    status === "done"
      ? "Hecho"
      : status === "not_done"
        ? "No realizado"
        : status === "not_applicable"
          ? "No aplica"
          : "Sin registrar";
  const quantity = h.entry?.quantity;
  return [
    label,
    quantity != null
      ? `${quantity}${h.target_quantity != null ? ` / ${h.target_quantity}` : ""} ${h.habit.unit ?? ""}`
      : h.target_quantity != null
        ? `Meta: ${h.target_quantity} ${h.habit.unit ?? ""}`
        : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

function Panel({
  title,
  sub,
  desktop,
  children,
}: {
  title: string;
  sub?: string;
  desktop?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section data-card className={`${CARD} ${desktop ? "salvia-desktop" : ""}`}>
      <h2 className="salvia-panel-title">{title}</h2>
      {sub && <p className="salvia-muted">{sub}</p>}
      {children}
    </section>
  );
}

/** Medidor semicircular (como el control de clima de la referencia) con el avance del objetivo del mes. */
function GoalGauge({ d }: { d: Dashboard }) {
  const view = d.month_goals.find((g) => g.goal.status === "active") ?? d.month_goals[0];
  if (!view)
    return (
      <Panel title="Objetivo del mes" sub="Aún no defines uno">
        <p className="mt-6 text-sm text-muted">
          ¿Qué quieres lograr este mes? <Link to="/objetivos/planificar">Defínelo</Link> y aquí verás tu
          avance.
        </p>
      </Panel>
    );
  const p = asProgress(view.progress);
  const measured = view.goal.progress_type !== "none";
  const ratio = Math.min(1, Math.max(0, p.ratio ?? (p.achieved ? 1 : 0)));
  const angle = Math.PI * (1 - ratio);
  const x = 100 + 80 * Math.cos(angle);
  const y = 92 - 80 * Math.sin(angle);
  return (
    <Panel title="Objetivo del mes" sub={view.goal.title}>
      <Link
        to={`/objetivos/${view.goal.id}`}
        className="block no-underline"
        aria-label={`Ver ${view.goal.title}`}
      >
        <svg
          viewBox="0 0 200 104"
          className="mx-auto mt-2 block w-full max-w-[190px]"
          role="img"
          aria-label={measured ? `Avance ${Math.round(ratio * 100)}%` : "Sin medición"}
        >
          <path d="M20 92 A80 80 0 0 1 180 92" fill="none" stroke="var(--c-border)" strokeWidth="2" />
          {measured && ratio > 0 && (
            <>
              <path
                d={`M20 92 A80 80 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)}`}
                fill="none"
                stroke="var(--c-accent)"
                strokeWidth="3"
                strokeLinecap="round"
              />
              <circle cx={x} cy={y} r="6" fill="var(--c-accent)" />
            </>
          )}
          <text x="100" y="80" textAnchor="middle" fill="var(--c-text)" fontSize="26" fontWeight="300">
            {measured ? `${Math.round(ratio * 100)}%` : "—"}
          </text>
        </svg>
        <p className="mt-1 text-center text-sm text-muted">
          {measured ? describeProgress(view.goal, p) : "Objetivo sin medición"}
        </p>
      </Link>
    </Panel>
  );
}

function Ring({ done, total }: { done: number; total: number }) {
  const c = 2 * Math.PI * 40;
  const frac = total ? done / total : 0;
  return (
    <svg
      viewBox="0 0 100 100"
      className="mx-auto mt-2 block size-24"
      role="img"
      aria-label={`${done} de ${total} hechos`}
    >
      <circle cx="50" cy="50" r="40" fill="none" stroke="var(--c-border)" strokeWidth="6" />
      {total > 0 && done > 0 && (
        <circle
          cx="50"
          cy="50"
          r="40"
          fill="none"
          stroke="var(--c-accent)"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={`${(c * frac).toFixed(1)} ${c.toFixed(1)}`}
          transform="rotate(-90 50 50)"
        />
      )}
      <text x="50" y="57" textAnchor="middle" fill="var(--c-text)" fontSize="20" fontWeight="300">
        {total ? `${done}/${total}` : "—"}
      </text>
    </svg>
  );
}

/** Peso: último valor grande y las últimas mediciones como barras (en vez del gasto, que ya está en Finanzas). */
function WeightCard({ w }: { w: Dashboard["weight"] }) {
  const pts = w.points.slice(-8);
  // Siempre 8 ranuras: con pocas mediciones las vacías quedan tenues en vez de estirar una sola barra a todo lo ancho.
  const empty = Math.max(0, 8 - pts.length);
  const kgs = pts.map((p) => p.kg);
  const min = Math.min(...kgs);
  const max = Math.max(...kgs);
  const change = w.change_week;
  return (
    <Panel
      title="Peso"
      sub={
        change !== null && change !== undefined
          ? `${change > 0 ? "+" : ""}${formatNumber(change, 1)} kg esta semana`
          : w.goal_kg
            ? `Meta ${formatNumber(w.goal_kg, 1)} kg`
            : "Anótalo en tu check-in"
      }
      desktop
    >
      <p className="mt-3 text-[30px] font-light leading-none tabular-nums">
        {w.last ? formatNumber(w.last.kg, 1) : "—"}
        <span className="ml-1 text-sm text-muted">kg</span>
      </p>
      <p className="salvia-hint">
        {w.goal_kg != null ? `Meta: ${formatNumber(w.goal_kg, 1)} kg` : "Sin meta de peso"}
        {w.direction
          ? ` · ${{ decrease: "Bajar", increase: "Subir", maintain: "Mantener" }[w.direction] ?? w.direction}`
          : ""}
      </p>
      {w.last && <p className="salvia-hint">Último registro: {formatLongDate(w.last.date)}</p>}
      <div className="mt-3 flex h-10 items-end gap-1.5" aria-hidden>
        {Array.from({ length: empty }, (_, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: ranuras vacías sin identidad propia
          <div key={`e${i}`} className="h-[12%] flex-1 rounded-t bg-surface-2/60" />
        ))}
        {pts.map((p, i) => (
          <div
            key={p.date}
            className={`flex-1 rounded-t ${i === pts.length - 1 ? "bg-accent" : "bg-surface-2"}`}
            style={{ height: `${max > min ? 25 + ((p.kg - min) / (max - min)) * 75 : 60}%` }}
          />
        ))}
      </div>
    </Panel>
  );
}

/** Objetivos de hoy: los hábitos que tocan hoy, con un interruptor grande que guarda al instante. */
function TodayGoals({
  habits,
  today,
  view,
  readOnly,
}: {
  habits: HabitDay[];
  today: string;
  view: DayView;
  readOnly: boolean;
}) {
  const { setEntry, clearEntry } = useHabitMutations();
  const toast = useToast();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const done = habits.filter((h) => h.entry?.status === "done").length;

  const toggle = async (h: HabitDay) => {
    if (busy || readOnly || needsQuantity(h, view)) return;
    setError(null);
    setBusy(h.habit.id);
    try {
      if (h.entry?.status === "done") await clearEntry.mutateAsync({ id: h.habit.id, date: today });
      else
        await setEntry.mutateAsync({
          id: h.habit.id,
          date: today,
          body: { status: "done", version: h.entry?.version ?? null },
        });
    } catch (e) {
      const message =
        e instanceof ApiError && e.isConflict
          ? "Este hábito cambió en otro dispositivo. Revisa su estado en Mi día antes de volver a guardar."
          : "No se pudo guardar. Revisa tu conexión e inténtalo de nuevo.";
      setError(message);
      toast.show(message, { tone: "error" });
    } finally {
      setBusy(null);
    }
  };

  return (
    <section aria-labelledby="hoy-objetivos">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="hoy-objetivos" className="text-lg font-normal">
          Objetivos de hoy{" "}
          {habits.length > 0 && (
            <span className="text-muted">
              / {done} de {habits.length} hechos
            </span>
          )}
        </h2>
        <Link to="/objetivos" className="text-xs text-muted">
          Ver todos los objetivos →
        </Link>
      </div>
      {error && (
        <p role="alert" className="salvia-notice">
          {error} <Link to={`/hoy?date=${today}`}>Revisar Mi día</Link>
        </p>
      )}
      {habits.length === 0 ? (
        <div className="rounded-[20px] border border-dashed border-line bg-surface/80 p-5 text-sm text-muted">
          Aún no tienes hábitos para hoy. <Link to="/objetivos/planificar">Planifica tus objetivos</Link> y
          aquí aparecerán con un interruptor para marcarlos.
        </div>
      ) : (
        <ul data-card className="salvia-card salvia-habit-list divide-y divide-line">
          {habits.map((h) => {
            const t = asToday(h.progress);
            const isDone = h.entry?.status === "done";
            const detail = [
              h.goal_title ?? (h.habit.kind === "fixed" ? "Hábito fijo" : null),
              t.week_target ? `${t.week_done ?? 0}/${t.week_target} esta semana` : null,
              !t.required_today ? "opcional hoy" : null,
            ].filter(Boolean);
            return (
              <li key={h.habit.id} className="flex items-center gap-4 px-4 py-3.5">
                <div className="min-w-0 flex-1">
                  <p className={`text-[15px] ${isDone ? "text-muted line-through decoration-1" : ""}`}>
                    {h.habit.name}
                  </p>
                  {detail.length > 0 && <p className="mt-0.5 text-xs text-muted">{detail.join(" · ")}</p>}
                  <p className="salvia-hint">{habitValue(h)}</p>
                </div>
                {needsQuantity(h, view) || readOnly ? (
                  <Link className="salvia-pill" to={`/hoy?date=${today}`}>
                    Registrar
                  </Link>
                ) : (
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isDone}
                    aria-label={`${h.habit.name}: ${isDone ? "hecho" : "pendiente"}`}
                    disabled={busy !== null}
                    onClick={() => void toggle(h)}
                    className={`relative h-8 w-14 shrink-0 cursor-pointer rounded-full border transition-colors disabled:opacity-60 ${isDone ? "border-accent bg-accent" : "border-line bg-surface-2"}`}
                  >
                    <span
                      className={`absolute top-1 size-[22px] rounded-full transition-all ${isDone ? "left-[29px] bg-white" : "left-1 bg-muted"}`}
                    />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** Los hábitos cuantitativos siempre pasan por el formulario y su validación/cola existente. */
export function needsQuantity(h: HabitDay, view: DayView): boolean {
  return (
    !!h.habit.unit ||
    h.target_quantity != null ||
    !!view.morning_routine?.items.some(
      (item) => item.habit_id === h.habit.id && item.input_mode !== "checkbox",
    )
  );
}
