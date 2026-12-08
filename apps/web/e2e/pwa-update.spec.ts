import { readFile, writeFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { devLogin } from "./helpers";

// Cambiar solo el archivo generado reproduce dos despliegues reales sin simular el registro del worker.
// El finally restaura el build para que las otras pruebas usen el mismo artefacto.
for (const controlled of [false, true]) {
test(`Actualizar recarga y conserva el borrador (${controlled ? "sesión controlada" : "primera sesión"})`, async ({ page }) => {
  const swPath = new URL("../dist/sw.js", import.meta.url);
  const original = await readFile(swPath, "utf8");
  await devLogin(page, 111);
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  if (controlled) {
    await page.reload();
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  } else {
    expect(await page.evaluate(() => navigator.serviceWorker.controller)).toBeNull();
  }
  await page.getByLabel("Peso (kg, opcional)").fill("73.25");
  await page.waitForTimeout(800);
  await page.evaluate(() => { (window as unknown as { updateProbe: string }).updateProbe = "old"; });
  try {
    await writeFile(swPath, `${original}\n// update-test-${Date.now()}\n`);
    await page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r?.update(); });
    await expect(page.getByRole("button", { name: "Actualizar", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Actualizar", exact: true }).click();
    await expect.poll(async () => page.evaluate(() => (window as unknown as { updateProbe?: string }).updateProbe).catch(() => "old"), { timeout: 10000 }).toBeUndefined();
    await expect(page.getByLabel("Peso (kg, opcional)")).toHaveValue("73.25");
    await expect(page.getByRole("button", { name: "Actualizar", exact: true })).toHaveCount(0);
  } finally {
    await writeFile(swPath, original);
  }
});

}

test("Después oculta el aviso sin activar ni recargar", async ({ page }) => {
  const swPath = new URL("../dist/sw.js", import.meta.url);
  const original = await readFile(swPath, "utf8");
  await devLogin(page, 111);
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload();
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await page.evaluate(() => { (window as unknown as { updateProbe: string }).updateProbe = "old"; });
  try {
    await writeFile(swPath, `${original}\n// later-test-${Date.now()}\n`);
    await page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r?.update(); });
    await expect(page.getByRole("button", { name: "Después", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Después", exact: true }).click();
    await expect(page.getByRole("button", { name: "Actualizar", exact: true })).toHaveCount(0);
    expect(await page.evaluate(() => (window as unknown as { updateProbe?: string }).updateProbe)).toBe("old");
    expect(await page.evaluate(async () => Boolean((await navigator.serviceWorker.getRegistration())?.waiting))).toBe(true);
  } finally { await writeFile(swPath, original); }
});
