import { useState } from "react";
import { Link } from "react-router";
import { Button } from "../../components/ui/Button";
import { Card, PageHeader } from "../../components/ui/Display";
import { SelectField, TextField } from "../../components/ui/Field";
import { QueryState } from "../../components/ui/States";
import { errorMessage } from "../../lib/errors";
import { todayIso } from "../../lib/format";
import { useAuth } from "../auth/AuthProvider";
import { HabitFormDialog } from "../habits/HabitForm";
import { type HabitSummary, useHabits } from "../habits/habitsApi";
import { useSaveSettings, useSettings } from "../settings/settingsApi";
import { type MorningRoutine, type RoutineItem, useMorningRoutine, useRoutineMutations } from "./routinesApi";

export function RoutinePage() {
  const routine = useMorningRoutine();
  const { me } = useAuth();
  const habits = useHabits(todayIso(me?.settings.timezone ?? "America/Monterrey"));
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <PageHeader
        title="Tu rutina de la mañana"
        subtitle="Elige qué hacer, en qué orden y cómo registrarlo. Esta configuración solo cambia tu cuenta."
      />
      <QueryState query={routine}>
        {(r) => (
          <QueryState query={habits}>
            {(list) => <RoutineEditor key={r.version} routine={r} habits={list} />}
          </QueryState>
        )}
      </QueryState>
      <WakeTime />
      <Link to="/hoy?guiado=manana">Abrir mi mañana</Link>
    </div>
  );
}
function RoutineEditor({ routine, habits }: { routine: MorningRoutine; habits: HabitSummary[] }) {
  const [name, setName] = useState(routine.name);
  const [items, setItems] = useState<RoutineItem[]>(routine.items);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const { update, apply } = useRoutineMutations();
  const busy = update.isPending || apply.isPending;
  const change = (i: number, patch: Partial<RoutineItem>) =>
    setItems(items.map((item, n) => (n === i ? { ...item, ...patch } : item)));
  const move = (i: number, delta: number) => {
    const next = [...items];
    const a = next[i];
    const b = next[i + delta];
    if (!a || !b) return;
    next[i] = b;
    next[i + delta] = a;
    setItems(next);
  };
  const run = async (action: () => Promise<unknown>) => {
    setError(null);
    setMessage("");
    try {
      await action();
      setMessage("Rutina guardada");
    } catch (e) {
      setError(errorMessage(e));
    }
  };
  return (
    <>
      {routine.version === 0 && (
        <Card title="Elige un punto de partida">
          <p className="mb-3 text-sm text-muted">
            Se copiará a tu cuenta. Después puedes cambiarlo todo; no se modifican tus hábitos actuales.
          </p>
          <div className="space-y-2">
            {[
              ["blank", "En blanco", "Elige entre tus hábitos o crea los tuyos."],
              ["minimal", "Mínima", "Preparar mi espacio y revisar mi día: dos casillas."],
              [
                "quantities",
                "Con cantidades",
                "Preparar mi espacio, moverme (minutos obligatorios) y leer (+1 página).",
              ],
            ].map(([key, label, detail]) => (
              <div key={key} className="rounded-xl border border-line p-3">
                <p className="mb-2 text-sm">{detail}</p>
                <Button disabled={busy} onClick={() => void run(() => apply.mutateAsync(key ?? "blank"))}>
                  Empezar: {label}
                </Button>
              </div>
            ))}
          </div>
        </Card>
      )}
      <Card title="Personaliza tu lista">
        <fieldset disabled={busy} className="space-y-3">
          <TextField
            label="Nombre de la rutina"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={100}
          />
          {items.map((item, i) => {
            const habit = habits.find((h) => h.habit.id === item.habit_id)?.habit;
            return (
              <div key={item.habit_id} className="space-y-2 rounded-xl border border-line p-3">
                <p className="font-medium">
                  {i + 1}. {habit?.name ?? "Hábito no disponible (quítalo de la rutina)"}
                </p>
                <SelectField
                  label={`Registro de ${habit?.name ?? "hábito"}`}
                  value={item.input_mode}
                  onChange={(e) =>
                    change(i, {
                      input_mode: e.target.value,
                      increment: e.target.value === "counter" ? "1" : null,
                    })
                  }
                >
                  <option value="checkbox">Casilla</option>
                  <option value="value" disabled={!habit?.unit}>
                    Dato obligatorio
                  </option>
                  <option value="counter" disabled={!habit?.unit}>
                    Sumar cantidad
                  </option>
                </SelectField>
                {!habit?.unit && (
                  <p className="text-xs text-muted">
                    Para cantidades, agrega una unidad desde el detalle del hábito.
                  </p>
                )}
                {item.input_mode === "counter" && (
                  <TextField
                    label={`Sumar por toque (${habit?.unit ?? "unidades"})`}
                    inputMode="decimal"
                    value={item.increment ?? ""}
                    onChange={(e) => change(i, { increment: e.target.value })}
                  />
                )}
                <div className="flex flex-wrap gap-2">
                  <Button variant="secondary" disabled={i === 0} onClick={() => move(i, -1)}>
                    Subir
                  </Button>
                  <Button variant="secondary" disabled={i === items.length - 1} onClick={() => move(i, 1)}>
                    Bajar
                  </Button>
                  <Button variant="secondary" onClick={() => setItems(items.filter((_, n) => n !== i))}>
                    Quitar
                  </Button>
                  <Link to={`/habitos/${item.habit_id}`}>Editar hábito</Link>
                </div>
              </div>
            );
          })}
          <SelectField
            label="Agregar un hábito existente"
            value=""
            onChange={(e) => {
              if (e.target.value)
                setItems([...items, { habit_id: e.target.value, input_mode: "checkbox", increment: null }]);
            }}
          >
            <option value="">Elige…</option>
            {habits
              .filter((h) => !h.habit.archived_at && !items.some((i) => i.habit_id === h.habit.id))
              .map((h) => (
                <option key={h.habit.id} value={h.habit.id}>
                  {h.habit.name}
                </option>
              ))}
          </SelectField>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => setCreating(true)}>
              Crear hábito
            </Button>
            <Button
              loading={update.isPending}
              onClick={() => void run(() => update.mutateAsync({ name, version: routine.version, items }))}
            >
              Guardar rutina
            </Button>
          </div>
        </fieldset>
        {message && (
          <p role="status" className="mt-3 text-sm">
            {message}
          </p>
        )}
        {error && (
          <div role="alert" className="mt-3 text-sm text-danger">
            {error}{" "}
            <Link reloadDocument to="/rutina">
              Recargar la configuración guardada
            </Link>
          </div>
        )}
      </Card>
      <HabitFormDialog open={creating} onClose={() => setCreating(false)} />
    </>
  );
}
function WakeTime() {
  const settings = useSettings();
  const { save, saving } = useSaveSettings();
  const [time, setTime] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  return (
    <Card title="¿A qué hora empieza tu día?">
      <p className="mb-3 text-sm text-muted">
        El mensaje de Telegram se programa a esta hora en tu zona. También puedes apagarlo en Ajustes.
      </p>
      <TextField
        label="Me despierto a las"
        type="time"
        value={time ?? settings.data?.morning_time.slice(0, 5) ?? "07:00"}
        onChange={(e) => {
          setTime(e.target.value);
          setSaved(false);
        }}
      />
      <Button
        className="mt-3"
        disabled={!settings.data || !time}
        loading={saving}
        onClick={() => {
          if (!time) return;
          setError(null);
          void save({ morning_time: `${time}:00`, morning_enabled: true })
            .then(() => setSaved(true))
            .catch((e: unknown) => setError(errorMessage(e)));
        }}
      >
        Guardar hora y activar mensaje
      </Button>
      {saved && <p role="status">Hora guardada</p>}
      {(error || settings.isError) && (
        <p role="alert" className="text-sm text-danger">
          {error ?? errorMessage(settings.error)}
        </p>
      )}
    </Card>
  );
}
