import { expect, test } from "@playwright/test";
import { devLogin, expectNoHorizontalOverflow, todayLocal } from "./helpers";

test("rutina propia: configurar, completar y recargar sin mezclar cuentas", async ({page, browser}, info) => {
  // El servidor E2E es efímero; aislar este caso de las otras pruebas de la misma cuenta.
  await devLogin(page, 222, "/rutina");
  await page.goto("/rutina");
  await expect(page.getByRole("button", {name:"Guardar rutina"})).toBeVisible();
  const starter = page.getByRole("button", {name:"Empezar: Con cantidades"});
  if (await starter.isVisible()) await starter.click();
  await expect(page.getByLabel("Registro de Moverme")).toBeVisible();
  await expect(page.getByRole("button", {name:"Guardar rutina"})).toBeVisible();
  await page.getByLabel("Nombre de la rutina").fill("Mi lista de prueba");
  await Promise.all([page.waitForResponse((r) => r.url().endsWith("/api/v1/morning-routine") && r.request().method() === "PUT"), page.getByRole("button", {name:"Guardar rutina"}).click()]);
  await expect(page.getByLabel("Nombre de la rutina")).toHaveValue("Mi lista de prueba");
  await page.reload();
  await expect(page.getByLabel("Nombre de la rutina")).toHaveValue("Mi lista de prueba");
  await expectNoHorizontalOverflow(page, "/rutina");
  await page.goto(`/hoy?date=${todayLocal()}&guiado=manana`);
  await expect(page.getByRole("heading", {name:"Mi lista de prueba"})).toBeVisible();
  const check = page.getByRole("checkbox", {name:"Moverme",exact:true});
  await check.check();
  await page.getByLabel("Cantidad de Moverme (min) · obligatoria").fill("");
  await page.getByRole("button", {name:"Guardar y empezar el día"}).click();
  await expect(page.getByRole("alert")).toContainText("Registra la cantidad");
  await page.getByLabel("Cantidad de Moverme (min) · obligatoria").fill("15");
  const counter = page.getByLabel("Cantidad de Leer (páginas) · obligatoria");
  if (await counter.isVisible()) await counter.fill("0");
  await page.getByRole("button", {name:"+1 páginas"}).click();
  await expectNoHorizontalOverflow(page, "/hoy?guiado=manana");
  await page.screenshot({path:`test-results/screens/${info.project.name}_rutina_manana.png`,fullPage:true});
  await page.getByRole("button", {name:"Guardar y empezar el día"}).click();
  await expect(page).toHaveURL(/\/$/);
  await page.goto(`/hoy?date=${todayLocal()}&guiado=manana`);
  await expect(page.getByLabel("Cantidad de Moverme (min) · obligatoria")).toHaveValue("15");
  await expect(page.getByLabel("Cantidad de Leer (páginas) · obligatoria")).toHaveValue("1");
  // Otra sesión de la misma cuenta ve el registro guardado desde la mañana móvil.
  const sameAccount = await browser.newContext();
  try {
    const dashboard = await sameAccount.newPage();
    await devLogin(dashboard, 222, "/");
    await dashboard.goto("/");
    const routine = dashboard.getByRole("region", {name:"Mi lista de prueba"});
    await expect(routine).toBeVisible();
    await expect(routine.getByText(/Hecho · 15/)).toBeVisible();
    await expect(routine.getByText("Check-in de mañana guardado.")).toBeVisible();
  } finally { await sameAccount.close(); }
  const other = await browser.newContext();
  const otherPage = await other.newPage();
  await devLogin(otherPage, 111, "/rutina");
  await otherPage.goto("/rutina");
  await expect(otherPage.getByLabel("Nombre de la rutina")).not.toHaveValue("Mi lista de prueba");
  await other.close();
});
