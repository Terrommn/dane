import { expect, test } from "@playwright/test";
import { devLogin, expectNoHorizontalOverflow, signedInitData, TELEGRAM_STUB } from "./helpers";

test("Salvia: configuración real y navegación sin datos de demostración", async ({ page }, info) => {
  await devLogin(page, 222, "/");
  await page.goto("/");
  await expect(page.locator(".home-salvia")).toBeVisible();
  await expect(page.getByText("Dale forma a esa idea.", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /Capturar una idea/ })).toHaveAttribute("href", "/captura/nueva");
  await page.getByRole("combobox", { name: "Apariencia" }).selectOption("light");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.reload();
  await expect(page.getByRole("combobox", { name: "Apariencia" })).toHaveValue("light");
  await page.getByRole("combobox", { name: "Apariencia" }).selectOption("dark");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("combobox", { name: "Apariencia" }).selectOption("system");
  await expectNoHorizontalOverflow(page, "/");
  if (info.project.name === "escritorio") {
    await page.getByRole("button", { name: "Mi configuración", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Mi configuración" });
    await expect(dialog).toBeVisible();
    await dialog.getByLabel("Prioridad del día", { exact: true }).uncheck();
    await dialog.getByRole("button", { name: "Guardar mi inicio" }).click();
    await expect(dialog).not.toBeVisible();
    await expect(page.getByRole("heading", { name: "Espacio para lo importante.", exact: true })).toHaveCount(0);
    await page.reload();
    await expect(page.locator(".salvia-priority")).toHaveCount(0);
    await page.getByRole("button", { name: "Mi configuración", exact: true }).click();
    await dialog.getByLabel("Prioridad del día", { exact: true }).check();
    await dialog.getByRole("button", { name: "Guardar mi inicio" }).click();
    await expect(dialog).not.toBeVisible();
    await page.goto("/agenda");
    const nav = page.getByRole("navigation", { name: "Navegación principal" });
    await expect(nav.getByRole("link", { name: "Agenda", exact: true })).toHaveAttribute("aria-current", "page");
    await expect.poll(() => nav.evaluate(element => {
      const active = element.querySelector('a[aria-current="page"]')?.getBoundingClientRect();
      const bubble = element.querySelector('.salvia-selection-bubble')?.getBoundingClientRect();
      return active && bubble ? Math.abs(active.x-bubble.x)+Math.abs(active.y-bubble.y) : 100;
    })).toBeLessThan(2);
  } else {
    await expect(page.getByRole("navigation", { name: "Navegación inferior" })).toBeVisible();
    await page.getByRole("link", { name: "Mi configuración", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Mi configuración", exact: true })).toBeVisible();
  }
});

test("Salvia Mini App: tema compartido, safe areas y sesión de Telegram", async ({ page }) => {
  await page.route("https://telegram.org/js/telegram-web-app.js*", r => r.fulfill({status:200,contentType:"application/javascript",body:TELEGRAM_STUB}));
  await page.goto(`/#tgWebAppData=${encodeURIComponent(signedInitData(111))}&tgWebAppVersion=8.0`);
  await expect(page.locator(".home-salvia")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-telegram", "true");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  const theme = await page.evaluate(() => ({
    bg:getComputedStyle(document.body).backgroundColor,
    safe:getComputedStyle(document.documentElement).getPropertyValue("--safe-top"),
  }));
  expect(theme.bg).toBe("rgb(32, 43, 37)");
  expect(theme.safe.trim()).toBe("48px");
  await expectNoHorizontalOverflow(page, "/ Telegram");
});
