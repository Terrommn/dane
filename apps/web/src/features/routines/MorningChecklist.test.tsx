import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { HabitMark } from "../today/checkin";
import { emptyForm } from "../today/checkin";
import type { GuidedCheckinProps } from "../today/GuidedCheckin";
import { MorningChecklist, RoutineCheck } from "./MorningChecklist";
import { addQuantity } from "./quantity";

afterEach(cleanup);
function Harness({ mode }: { mode: string }) {
  const [mark, setMark] = useState<HabitMark>({ status: null, reason: "", quantity: "" });
  return (
    <RoutineCheck
      item={{ habit_id: "habit", input_mode: mode, increment: mode === "counter" ? "0.25" : null }}
      name="Acción"
      unit="L"
      mark={mark}
      onChange={setMark}
    />
  );
}
describe("rutina", () => {
  it("una casilla toma un toque y solo los datos configurados aparecen después", () => {
    render(<Harness mode="value" />);
    expect(screen.queryByLabelText(/Cantidad de/)).toBeNull();
    fireEvent.click(screen.getByRole("checkbox", { name: "Acción" }));
    expect(screen.getByLabelText(/Cantidad de/).hasAttribute("required")).toBe(true);
    fireEvent.change(screen.getByLabelText(/Cantidad de/), { target: { value: "12" } });
    fireEvent.click(screen.getByRole("checkbox"));
    expect(screen.queryByLabelText(/Cantidad de/)).toBeNull();
  });
  it("sumar registra la cantidad y marca la acción", () => {
    render(<Harness mode="counter" />);
    fireEvent.click(screen.getByRole("button", { name: "+0.25 L" }));
    fireEvent.click(screen.getByRole("button", { name: "+0.25 L" }));
    expect((screen.getByLabelText(/Cantidad de/) as HTMLInputElement).value).toBe("0.5");
    expect((screen.getByRole("checkbox") as HTMLInputElement).checked).toBe(true);
  });
  it("suma milésimas exactas y rechaza texto inválido", () => {
    let value = "";
    for (let i = 0; i < 10; i++) value = addQuantity(value, "0.1") ?? "";
    expect(value).toBe("1");
    expect(addQuantity("1,25", "0.125")).toBe("1.375");
    expect(addQuantity("no", "1")).toBeNull();
  });
});

it("un guardado fallido mantiene abierta la mañana", async () => {
  const save = vi.fn().mockResolvedValue(false);
  const onDone = vi.fn();
  const props = {
    part: "manana",
    date: "2026-11-12",
    form: emptyForm(),
    update: vi.fn(),
    setHabit: vi.fn(),
    save,
    onDone,
    saving: false,
    finance: false,
    error: null,
    timeIn: () => "",
    view: {
      morning_routine: { name: "Mi mañana", version: 1, items: [] },
      habits: { fixed: [], month: [], week: [], other: [] },
      agenda: [],
      tasks_by_area: [],
    },
  } as unknown as GuidedCheckinProps;
  render(
    <MemoryRouter>
      <MorningChecklist {...props} />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Guardar y empezar el día" }));
  await waitFor(() => expect(save).toHaveBeenCalledWith({ morning_done: true }));
  expect(onDone).not.toHaveBeenCalled();
});
