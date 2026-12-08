import { expect, test } from "@playwright/test";
import { devLogin, expectNoHorizontalOverflow } from "./helpers";

test("inicio personal: persistir visibilidad sin afectar otra cuenta", async ({ page, browser }) => {
  await devLogin(page, 222, "/");
  await page.goto("/");
  await page.getByRole("link", { name: "Mi configuración", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Mi configuración", exact: true })).toBeVisible();
  await page.getByLabel("Objetivo del mes", { exact: true }).uncheck();
  await page.getByLabel("Lista de objetivos de hoy", { exact: true }).uncheck();
  await page.getByRole("button", { name: "Guardar mi inicio" }).click();
  await expect(page.getByText("Preferencias guardadas", { exact: true })).toBeVisible();
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Mi configuración", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Objetivo del mes", exact: true })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: /^Objetivos de hoy/ })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("heading", { name: /^Objetivos de hoy/ })).toHaveCount(0);
  const other = await browser.newContext();
  try {
    const otherPage = await other.newPage();
    await devLogin(otherPage, 111, "/");
    await otherPage.goto("/");
    await expect(otherPage.getByRole("heading", { name: "Objetivo del mes", exact: true })).toBeVisible();
  } finally {
    await other.close();
  }
  await page.getByRole("link", { name: "Mi configuración", exact: true }).click();
  await expect(page.getByLabel("Objetivo del mes", { exact: true })).not.toBeChecked();
  await page.getByLabel("Objetivo del mes", { exact: true }).check();
  await page.getByLabel("Lista de objetivos de hoy", { exact: true }).check();
  await page.getByRole("button", { name: "Guardar mi inicio" }).click();
  await expect(page.getByText("Preferencias guardadas", { exact: true })).toBeVisible();
  await expectNoHorizontalOverflow(page, "/ajustes");
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Objetivo del mes", exact: true })).toBeVisible();
});
