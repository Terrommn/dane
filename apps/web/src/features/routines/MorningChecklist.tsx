import { useId, useState } from "react";
import { Link } from "react-router";
import { Button } from "../../components/ui/Button";
import { TextField } from "../../components/ui/Field";
import { asToday } from "../habits/habitsApi";
import type { HabitMark } from "../today/checkin";
import type { GuidedCheckinProps } from "../today/GuidedCheckin";
import { normalizeDecimal, parseQuantity } from "../today/numbers";
import { addQuantity } from "./quantity";
import type { RoutineItem } from "./routinesApi";

export function MorningChecklist(p: GuidedCheckinProps) {
  const [error, setError] = useState<string | null>(null);
  const routine = p.view.morning_routine;
  const all = [...p.view.habits.fixed, ...p.view.habits.month, ...p.view.habits.week, ...p.view.habits.other];
  const items = (routine?.items ?? []).flatMap((item) => {
    const h = all.find((h) => h.habit.id === item.habit_id);
    return h && asToday(h.progress).shown !== false ? [{ item, h }] : [];
  });
  const finish = async () => {
    setError(null);
    for (const { item, h } of items) {
      const mark = p.form.habits[h.habit.id];
      if (mark?.status === "done" && item.input_mode !== "checkbox") {
        const parsed = parseQuantity(mark.quantity);
        if (!parsed.ok || parsed.value === null) {
          setError(`Registra la cantidad de «${h.habit.name}» antes de guardar.`);
          return;
        }
      }
    }
    if (await p.save({ morning_done: true })) p.onDone();
  };
  return (
    <div className="mx-auto max-w-xl space-y-4">
      <div className="flex flex-wrap justify-between gap-3 text-sm">
        <Link to={`/hoy?date=${p.date}`}>Formulario completo</Link>
        <Link to="/rutina">Configurar mi mañana</Link>
      </div>
      <h1 className="font-serif text-3xl">{routine?.name ?? "Mi mañana"}</h1>
      <p className="text-sm text-muted">
        Una casilla por acción. Marca lo que hiciste; puedes guardar aunque queden pendientes.
      </p>
      {!routine?.version ? (
        <div className="rounded-xl border border-line p-4">
          <p>Empieza con una plantilla o elige tus propios hábitos.</p>
          <Link to="/rutina">Preparar mi rutina</Link>
        </div>
      ) : items.length === 0 ? (
        <p className="text-muted">No hay hábitos de esta rutina para hoy.</p>
      ) : (
        <fieldset disabled={p.saving} className="space-y-3">
          <legend className="sr-only">Hábitos de la mañana</legend>
          {items.map(({ item, h }) => (
            <RoutineCheck
              key={h.habit.id}
              item={item}
              name={h.habit.name}
              unit={h.habit.unit}
              target={h.target_quantity}
              mark={p.form.habits[h.habit.id] ?? { status: null, reason: "", quantity: "" }}
              onChange={(mark) => {
                setError(null);
                p.setHabit(h.habit.id, mark);
              }}
            />
          ))}
        </fieldset>
      )}
      {p.finance && (
        <details className="rounded-xl border border-line p-4">
          <summary className="cursor-pointer font-medium">Planear un gasto (opcional)</summary>
          <div className="mt-3 space-y-3">
            <label className="flex min-h-11 items-center gap-2">
              <input
                type="checkbox"
                checked={p.form.planned_spend_none}
                onChange={(e) => p.update({ planned_spend_none: e.target.checked })}
              />
              No planeo gastar nada hoy
            </label>
            {!p.form.planned_spend_none && (
              <>
                <TextField
                  label="¿En qué?"
                  value={p.form.planned_spend_text}
                  onChange={(e) => p.update({ planned_spend_text: e.target.value })}
                />
                <TextField
                  label="Monto en pesos (opcional)"
                  inputMode="decimal"
                  value={p.form.planned_spend_amount}
                  onChange={(e) => p.update({ planned_spend_amount: e.target.value })}
                />
              </>
            )}
          </div>
        </details>
      )}
      <section className="rounded-xl border border-line p-4">
        <h2 className="font-medium">Tu día</h2>
        {p.view.agenda.length === 0 && <p className="text-sm text-muted">Sin eventos hoy.</p>}
        <ul className="mt-2 space-y-2 text-sm">
          {p.view.agenda.map((e) => (
            <li key={e.id}>
              {e.all_day ? "Todo el día" : p.timeIn(e.starts_at)} · {e.title}
            </li>
          ))}
        </ul>
        <ul className="mt-2 space-y-2 text-sm">
          {p.view.tasks_by_area
            .flatMap((a) => a.tasks)
            .filter((t) => t.status !== "done")
            .slice(0, 6)
            .map((t) => (
              <li key={t.id}>{t.title}</li>
            ))}
        </ul>
      </section>
      {(error || p.error) && (
        <p role="alert" className="text-sm text-danger">
          {error ?? p.error}
        </p>
      )}
      <div className="sticky bottom-0 bg-bg/95 py-4">
        <Button className="w-full" loading={p.saving} onClick={() => void finish()}>
          Guardar y empezar el día
        </Button>
      </div>
    </div>
  );
}
export function RoutineCheck({
  item,
  name,
  unit,
  target,
  mark,
  onChange,
}: {
  item: RoutineItem;
  name: string;
  unit?: string | null;
  target?: string | null;
  mark: HabitMark;
  onChange: (m: HabitMark) => void;
}) {
  const id = useId();
  const done = mark.status === "done";
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="rounded-xl border border-line bg-surface p-3">
      <label className="flex min-h-11 cursor-pointer items-center gap-3 font-medium">
        <input
          className="size-5 accent-[var(--c-accent)]"
          type="checkbox"
          checked={done}
          onChange={(e) => onChange({ ...mark, status: e.target.checked ? "done" : null, reason: "" })}
        />
        {name}
      </label>
      {item.input_mode === "counter" && (
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <Button
            variant="secondary"
            onClick={() => {
              const quantity = addQuantity(mark.quantity, item.increment ?? "1");
              if (quantity === null) {
                setError("Corrige la cantidad antes de sumar");
                return;
              }
              setError(null);
              onChange({ ...mark, status: "done", quantity, reason: "" });
            }}
          >
            +{normalizeDecimal(item.increment ?? "1")} {unit}
          </Button>
          <span aria-live="polite">
            {mark.quantity || "0"}
            {target ? ` / ${target}` : ""} {unit}
          </span>
        </div>
      )}
      {done && item.input_mode !== "checkbox" && (
        <div className="mt-3">
          <label htmlFor={id} className="mb-1 block text-sm">
            Cantidad de {name} ({unit}) · obligatoria
          </label>
          <input
            id={id}
            inputMode="decimal"
            required
            value={mark.quantity}
            aria-invalid={!mark.quantity.trim() || undefined}
            onChange={(e) => onChange({ ...mark, quantity: e.target.value })}
            className="min-h-11 w-full rounded-lg border border-line bg-surface px-3"
          />
        </div>
      )}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
