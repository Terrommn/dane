export type ThemePreference = "light" | "dark" | "system";
const KEY = "dane.theme";

export function readThemePreference(): ThemePreference {
  try {
    const value = localStorage.getItem(KEY);
    if (value === "light" || value === "dark") return value;
  } catch {
    /* Storage may be unavailable in private browsers. */
  }
  return "system";
}

export function applyTheme(root: HTMLElement = document.documentElement) {
  const preference = readThemePreference();
  const inherited = root.dataset.telegramTheme;
  if (preference !== "system") root.dataset.theme = preference;
  else if (inherited === "light" || inherited === "dark") root.dataset.theme = inherited;
  else delete root.dataset.theme;
}

export function setThemePreference(value: ThemePreference) {
  try {
    localStorage.setItem(KEY, value);
  } catch {
    /* Apply for this session anyway. */
  }
  applyTheme();
  if (value !== "system") document.documentElement.dataset.theme = value;
  window.dispatchEvent(new Event("dane-theme-change"));
}
