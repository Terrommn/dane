import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../../lib/errors";
import { HomePage } from "./HomePage";

const state = vi.hoisted(() => ({
  modules: {} as Record<string, boolean>,
  done: false,
  dayError: false,
  online: true,
  conflicts: [] as unknown[],
  setEntry: vi.fn().mockResolvedValue(undefined),
  clearEntry: vi.fn().mockResolvedValue(undefined),
  refresh: vi.fn(),
}));
vi.mock("../auth/AuthProvider", () => ({
  useAuth: () => ({
    me: {
      user: { display_name: "Usuario" },
      settings: { timezone: "America/Monterrey", modules: state.modules },
    },
  }),
}));
vi.mock("../dashboard/DashboardPage", () => ({
  useDashboard: () => ({
    data: {
      month_goals: [],
      last_30_days: [],
      weight: { points: [], last: null, direction: "maintain", goal_kg: 70 },
    },
    refetch: state.refresh,
  }),
}));
vi.mock("../today/TodayPage", () => ({
  useDayView: () => ({
    isError: state.dayError,
    error: new Error("No se pudo cargar el día"),
    refetch: state.refresh,
    data: {
      checkin: null,
      habits: {
        fixed: [
          {
            habit: { id: "quantity", name: "Leer", unit: "páginas", kind: "custom" },
            progress: { shown: true, required_today: true },
            target_quantity: "5",
            entry: state.done ? { status: "done", quantity: "5", version: 1 } : null,
          },
          {
            habit: { id: "checkbox", name: "Preparar el día", kind: "custom" },
            progress: { shown: true, required_today: true },
            entry: null,
          },
        ],
        month: [],
        week: [],
        other: [],
      },
      morning_routine: {
        name: "Mi rutina",
        version: 1,
        items: [{ habit_id: "quantity", input_mode: "value" }],
      },
      tasks_by_area: [
        {
          area_name: "Personal",
          tasks: [
            { id: "done", title: "Tarea terminada", status: "done" },
            { id: "pending", title: "Preparar propuesta", status: "pending" },
          ],
        },
      ],
      agenda: [
        {
          id: "event",
          title: "Reunión de proyecto",
          source: "google",
          all_day: false,
          starts_at: "2026-12-08T17:00:00Z",
          ends_at: "2026-12-08T18:00:00Z",
        },
      ],
    },
  }),
}));
vi.mock("../habits/habitsApi", () => ({
  asToday: (value: unknown) => value,
  useHabitMutations: () => ({
    setEntry: { mutateAsync: state.setEntry },
    clearEntry: { mutateAsync: state.clearEntry },
  }),
}));
vi.mock("../../lib/offline/hooks", () => ({
  useSyncQueue: () => ({ online: state.online, items: [], conflicts: state.conflicts, errors: [] }),
}));
vi.mock("../../components/ui/Toast", () => ({ useToast: () => ({ show: vi.fn() }) }));

function mount() {
  return render(
    <MemoryRouter>
      <HomePage />
    </MemoryRouter>,
  );
}
afterEach(() => {
  cleanup();
  state.modules = {};
  state.done = false;
  state.dayError = false;
  state.online = true;
  state.conflicts = [];
  vi.clearAllMocks();
});

describe("Inicio Salvia", () => {
  it("usa pendientes reales, agenda Google y el formulario para cantidades", () => {
    mount();
    expect(screen.getByRole("heading", { name: "Preparar propuesta" })).toBeTruthy();
    expect(screen.queryByText("Tarea terminada")).toBeNull();
    expect(screen.getByText(/Google Calendar/)).toBeTruthy();
    expect(screen.queryByRole("switch", { name: /Leer/ })).toBeNull();
    expect(screen.getByRole("link", { name: "Abrir mi mañana" }).getAttribute("href")).toContain(
      "guiado=manana",
    );
    expect(screen.getByRole("link", { name: "Registrar" }).getAttribute("href")).toContain("/hoy?date=");
    fireEvent.click(screen.getByRole("switch", { name: /Preparar el día/ }));
    expect(state.setEntry).toHaveBeenCalledWith(
      expect.objectContaining({ id: "checkbox", body: { status: "done", version: null } }),
    );
  });

  it("refleja cantidades y finalización recibidas del servidor sin estado ficticio", () => {
    const page = mount();
    expect(screen.getByText("0 de 1")).toBeTruthy();
    state.done = true;
    page.rerender(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>,
    );
    expect(screen.getByText("1 de 1")).toBeTruthy();
    expect(screen.getAllByText("Hecho · 5 / 5 páginas")).toHaveLength(2);
  });

  it("respeta las secciones ocultas y permite reintentar errores del día", () => {
    state.modules = {
      home_today: false,
      home_priority: false,
      home_agenda: false,
      home_routine: false,
      home_goal: false,
      home_weight: false,
      home_habits: false,
      home_streak: false,
      home_brief: false,
      home_checkin: false,
      home_stats: false,
      home_background: false,
    };
    state.dayError = true;
    mount();
    expect(screen.queryByRole("heading", { name: "Mi rutina" })).toBeNull();
    expect(screen.queryByRole("heading", { name: "Lo que viene" })).toBeNull();
    expect(screen.queryByRole("heading", { name: "Objetivo del mes" })).toBeNull();
    expect(screen.getByText("No se pudo cargar el día")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Reintentar/ }));
    expect(state.refresh).toHaveBeenCalled();
  });
  it("ofrece revisión accesible cuando una mutación entra en conflicto", async () => {
    state.setEntry.mockRejectedValueOnce(new ApiError(409, "conflict", "Conflicto"));
    mount();
    fireEvent.click(screen.getByRole("switch", { name: /Preparar el día/ }));
    expect(await screen.findByRole("alert")).toHaveProperty(
      "textContent",
      expect.stringContaining("otro dispositivo"),
    );
    expect(screen.getByRole("link", { name: "Revisar Mi día" })).toBeTruthy();
  });

  it("dirige al flujo existente sin mutaciones simples cuando no hay conexión", () => {
    state.online = false;
    state.conflicts = [{}];
    mount();
    expect(screen.queryByRole("switch")).toBeNull();
    expect(screen.getByRole("status").textContent).toContain("Sin conexión");
    expect(screen.getByRole("link", { name: "Revisar sincronización" }).getAttribute("href")).toBe(
      "/sincronizacion",
    );
  });
});
