import { afterEach, expect, test } from "vitest";
import { applyTheme, readThemePreference, setThemePreference } from "./theme";

afterEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
  delete document.documentElement.dataset.telegramTheme;
});

test("explicit light persists and overrides Telegram dark", () => {
  document.documentElement.dataset.telegramTheme = "dark";
  setThemePreference("light");
  applyTheme();
  expect(readThemePreference()).toBe("light");
  expect(document.documentElement.dataset.theme).toBe("light");
});

test("dark switches immediately and system restores host preference", () => {
  setThemePreference("dark");
  expect(document.documentElement.dataset.theme).toBe("dark");
  setThemePreference("system");
  expect(document.documentElement.dataset.theme).toBeUndefined();
  document.documentElement.dataset.telegramTheme = "light";
  applyTheme();
  expect(document.documentElement.dataset.theme).toBe("light");
});
