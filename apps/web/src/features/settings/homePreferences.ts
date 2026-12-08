export const HOME_SECTIONS = [
  { key: "home_brief", label: "Resumen del día" },
  { key: "home_checkin", label: "Botón para empezar o cerrar el día" },
  { key: "home_priority", label: "Prioridad del día" },
  { key: "home_agenda", label: "Agenda de hoy" },
  { key: "home_routine", label: "Mi mañana" },
  { key: "home_goal", label: "Objetivo del mes" },
  { key: "home_habits", label: "Indicador de hábitos (escritorio)" },
  { key: "home_streak", label: "Racha (escritorio)" },
  { key: "home_weight", label: "Peso (escritorio)" },
  { key: "home_today", label: "Lista de objetivos de hoy" },
  { key: "home_stats", label: "Enlace a estadísticas (teléfono)" },
  { key: "home_background", label: "Aura de fondo" },
] as const;

export type HomeSection = (typeof HOME_SECTIONS)[number]["key"];

export function homeVisible(modules: unknown, key: HomeSection): boolean {
  return !modules || typeof modules !== "object" || (modules as Record<string, unknown>)[key] !== false;
}
