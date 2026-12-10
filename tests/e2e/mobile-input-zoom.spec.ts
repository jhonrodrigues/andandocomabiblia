import { expect, test } from "@playwright/test";
import { db } from "./helpers";
import { hashPassword } from "../../src/modules/accounts/password";

test("campos de digitação em páginas reais usam fonte mínima de 16px no mobile @mobile", async ({ browser }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile", "Verificação específica para viewport móvel");
  const email = `mobile-input-${Date.now()}@test.local`;
  const password = "senha-de-teste-123";
  const user = await db.user.create({ data: { email, name: "Teste móvel", passwordHash: await hashPassword(password) } });
  const ctx = await browser.newContext({ ...testInfo.project.use, baseURL: "http://localhost:3010" });
  try {
    const page = await ctx.newPage();
    await page.goto("/entrar");
    const emailInput = page.getByLabel("E-mail");
    expect(await emailInput.evaluate((el) => getComputedStyle(el).fontSize)).toBe("16px");

    const login = await ctx.request.post("/api/auth/login", { data: { email, password }, headers: { origin: "http://localhost:3010" } });
    expect(login.status()).toBe(200);
    await page.goto("/biblia/ler/John/3");
    await page.locator(".verse").first().waitFor();

    for (const select of await page.locator(".reader-controls select").all()) {
      expect(await select.evaluate((el) => getComputedStyle(el).fontSize)).toBe("16px");
    }
    await page.setViewportSize({ width: 844, height: 390 });
    for (const select of await page.locator(".reader-controls select").all()) {
      expect(parseFloat(await select.evaluate((el) => getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(16);
    }
    await page.setViewportSize({ width: 390, height: 844 });

    await page.locator(".verse").first().click();
    await page.getByRole("button", { name: "Salvar", exact: true }).click();
    const textarea = page.getByLabel("Nota (opcional)");
    expect(await textarea.evaluate((el) => getComputedStyle(el).fontSize)).toBe("16px");

  } finally {
    await ctx.close();
    await db.user.deleteMany({ where: { id: user.id } });
  }
});
