// La mañana usa una lista configurable; la noche conserva preguntas por pasos.
// Ambas comparten el borrador, la cola offline y la resolución de conflictos de Hoy.
import { useState } from "react";
import { Link } from "react-router";
import { Button } from "../../components/ui/Button";
import { TextArea } from "../../components/ui/Field";
import type { Schemas } from "../../lib/api";
import { formatMoney } from "../../lib/format";
import { HabitStatusControl } from "../habits/HabitStatusControl";
import { asToday } from "../habits/habitsApi";
import { MorningChecklist } from "../routines/MorningChecklist";
import type { CheckinForm, HabitMark } from "./checkin";
import { ListEditor } from "./ListEditor";

export type GuidedPart = "manana" | "noche";

type DayView = Schemas["DayView"];

export interface GuidedCheckinProps {
  part: GuidedPart;
  date: string;
  view: DayView;
  form: CheckinForm;
  update: (p: Partial<CheckinForm>) => void;
  setHabit: (id: string, m: HabitMark) => void;
  /** Guarda (con extras como morning_done) y resuelve cuando terminó el intento. */
  save: (extra?: Partial<CheckinForm>) => Promise<boolean>;
  saving: boolean;
  finance: boolean;
  error: string | null;
  onDone: () => void;
  timeIn: (instant: string | null | undefined) => string;
}

interface Step {
  key: string;
  tag: string;
  question: string;
  why: string;
  body: React.ReactNode;
}

export function GuidedCheckin(p: GuidedCheckinProps) {
  const [i, setI] = useState(0);
  const steps = eveningSteps(p);
  const step = steps[Math.min(i, steps.length - 1)];
  const last = i >= steps.length - 1;
  if (p.part === "manana") return <MorningChecklist {...p} />;
  if (!step) return null;

  const finish = async () => {
    if (await p.save(p.part === "manana" ? { morning_done: true } : { evening_done: true })) p.onDone();
  };

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-12rem)] max-w-xl flex-col">
      <div className="flex items-center justify-between text-sm">
        <Link
          to={`/hoy?date=${p.date}`}
          className="text-muted no-underline"
          title="Ver el formulario completo"
        >
          Formulario completo
        </Link>
        <span className="font-medium">Cierre del día</span>
        <span className="tabular-nums text-muted">
          {i + 1}/{steps.length}
        </span>
      </div>
      <div className="mt-3 flex gap-1" aria-hidden>
        {steps.map((s, n) => (
          <span key={s.key} className={`h-1 flex-1 rounded-full ${n <= i ? "bg-accent" : "bg-surface-2"}`} />
        ))}
      </div>

      <section aria-labelledby={`q-${step.key}`} className="mt-6 flex-1">
        <p className="text-xs font-semibold uppercase tracking-[0.08em] text-accent">{step.tag}</p>
        <h1 id={`q-${step.key}`} className="mt-2 font-serif text-[28px] font-normal leading-tight">
          {step.question}
        </h1>
        <p className="mt-2 text-sm text-muted">{step.why}</p>
        <div className="mt-6">{step.body}</div>
      </section>

      {p.error && (
        <p role="alert" className="mt-4 rounded-xl border border-danger p-3 text-sm text-danger">
          {p.error}
        </p>
      )}

      {/* Botones fijos abajo en el teléfono: se alcanzan con el pulgar sin desplazarse. */}
      <div
        className="sticky bottom-0 mt-6 flex gap-3 bg-bg/95 py-4 backdrop-blur"
        style={{ paddingBottom: "max(1rem, var(--safe-bottom))" }}
      >
        <Button
          variant="secondary"
          className="flex-1"
          disabled={i === 0}
          onClick={() => setI((n) => Math.max(0, n - 1))}
        >
          Atrás
        </Button>
        {last ? (
          <Button className="flex-[2]" loading={p.saving} onClick={() => void finish()}>
            Cerrar el día
          </Button>
        ) : (
          <Button className="flex-[2]" onClick={() => setI((n) => n + 1)}>
            Siguiente
          </Button>
        )}
      </div>
    </div>
  );
}

function eveningSteps(p: GuidedCheckinProps): Step[] {
  const { form, update, view } = p;
  const habits = [
    ...view.habits.fixed,
    ...view.habits.month,
    ...view.habits.week,
    ...view.habits.other,
  ].filter((h) => asToday(h.progress).shown !== false);
  const spent = view.derived.expenses_count
    ? ` Hoy registraste ${formatMoney(view.derived.expenses_total_cents, view.currency)} en gastos.`
    : "";
  return [
    {
      key: "habitos",
      tag: "Hábitos",
      question: "¿Qué hábitos cumpliste hoy?",
      why: 'Marca ✓ si lo hiciste, ✕ si no, y – si hoy no aplicaba (te pedirá el motivo). Lo que dejes sin marcar cuenta como "sin registrar".',
      body:
        habits.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-line p-4 text-sm text-muted">
            No tienes hábitos para hoy. Puedes crearlos en <Link to="/objetivos/planificar">Planificar</Link>.
          </p>
        ) : (
          <div className="space-y-2">
            {habits.map((h) => (
              <HabitStatusControl
                key={h.habit.id}
                name={h.habit.name}
                detail={h.goal_title ?? undefined}
                unit={h.habit.unit}
                mark={form.habits[h.habit.id] ?? { status: null, reason: "", quantity: "" }}
                onChange={(m) => p.setHabit(h.habit.id, m)}
              />
            ))}
          </div>
        ),
    },
    {
      key: "log",
      tag: "Tu día",
      question: "¿Qué pasó hoy?",
      why: `Una línea por cosa, en pasado. Lo automático (tareas cerradas, eventos, gastos) ya se registra solo.${spent}`,
      body: (
        <ListEditor
          label="Lo que pasó"
          items={form.log}
          onChange={(log) => update({ log })}
          placeholder="Ej. Terminé el reporte del cliente"
        />
      ),
    },
    {
      key: "reflexion",
      tag: "Reflexión",
      question: "¿Qué hiciste bien y qué harías distinto?",
      why: "Pensando en tus objetivos del mes y de la semana. Basta con una cosa de cada lado.",
      body: (
        <div className="space-y-5">
          <ListEditor
            label="Lo que hice bien"
            items={form.went_well}
            onChange={(went_well) => update({ went_well })}
          />
          <ListEditor
            label="Lo que haría distinto"
            items={form.went_badly}
            onChange={(went_badly) => update({ went_badly })}
          />
        </div>
      ),
    },
    {
      key: "cierre",
      tag: "Cerrar",
      question: "¿Algo más antes de cerrar?",
      why: "Notas libres, opcionales. Al cerrar, el bot no te vuelve a escribir hoy.",
      body: (
        <div className="space-y-5">
          <TextArea
            label="Notas (opcional)"
            rows={4}
            value={form.notes_md}
            onChange={(e) => update({ notes_md: e.target.value })}
          />
        </div>
      ),
    },
  ];
}
