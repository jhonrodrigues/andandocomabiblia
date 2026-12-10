import { expect, test } from "@playwright/test";
import { db } from "./helpers";
import { hashPassword } from "../../src/modules/accounts/password";

test("leitor compacto, confirmação livre e ícone do atalho @mobile", async ({ browser }) => {
  const email = `reader-mobile-${Date.now()}@test.local`;
  const password = "senha-de-teste-123";
  const user = await db.user.create({ data: { email, name: "Leitor", passwordHash: await hashPassword(password) } });
  const ctx = await browser.newContext({ baseURL: "http://localhost:3010" });
  try {
    const manifest = await ctx.request.get("/manifest.webmanifest");
    expect(manifest.status()).toBe(200);
    const data = await manifest.json();
    expect(data.display).toBe("standalone");
    expect(data.icons.map((i: { sizes: string }) => i.sizes)).toEqual(["192x192", "512x512"]);
    expect((await ctx.request.get(data.icons[0].src)).status()).toBe(200);
    const login = await ctx.request.post("/api/auth/login", { data: { email, password }, headers: { origin: "http://localhost:3010" } });
    expect(login.status()).toBe(200);
    const page = await ctx.newPage();
    await page.goto("/biblia");
    await expect(page.getByRole("link", { name: /Explorar a Bíblia/ })).toBeVisible();
    await page.goto("/biblia/ler/John/3");
    await page.locator(".verse").first().waitFor();
    await page.locator(".verse").first().click();
    await page.getByRole("button", { name: "Destacar", exact: true }).click();
    await page.getByRole("button", { name: "Destacar em Verde" }).click();
    await expect(page.locator(".verse").first()).toHaveAttribute("data-color", "moss");
    await expect(page.getByRole("region", { name: "Ações para os versículos selecionados" })).toHaveCount(0);
    await page.locator(".verse").nth(1).click();
    await page.getByRole("button", { name: "Destacar", exact: true }).click();
    await page.route("**/api/reader/highlights", (route) => route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: { message: "Tente novamente." } }) }));
    await page.getByRole("button", { name: "Destacar em Azul" }).click();
    await expect(page.getByRole("region", { name: "Ações para os versículos selecionados" })).toBeVisible();
    await expect(page.getByRole("alert").filter({ hasText: "Tente novamente" })).toBeVisible();
    await page.unroute("**/api/reader/highlights");
    await page.getByRole("button", { name: "Destacar em Azul" }).click();
    await expect(page.getByRole("region", { name: "Ações para os versículos selecionados" })).toHaveCount(0);
    await page.locator(".verse").nth(2).click();
    await page.getByRole("button", { name: "Salvar", exact: true }).click();
    await page.getByLabel("Nota (opcional)").fill("Nota de teste");
    await page.getByRole("dialog").getByRole("button", { name: "Salvar", exact: true }).click();
    await expect(page.getByRole("region", { name: "Ações para os versículos selecionados" })).toHaveCount(0);
    await expect(page.getByLabel("Edição")).toBeVisible();
    await expect(page.getByLabel("Livro")).toBeVisible();
    await expect(page.getByLabel("Capítulo", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Marcar como lido" }).click();
    await expect(page.getByRole("button", { name: "Desmarcar capítulo" })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("button", { name: "Desmarcar capítulo" })).toBeVisible();
    expect(await db.readingProgress.count({ where: { userId: user.id } })).toBe(0);
    await page.getByRole("button", { name: "Desmarcar capítulo" }).click();
    await expect(page.getByRole("button", { name: "Marcar como lido" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    const swipe = async (startX: number, endX: number, startY = 120, endY = 125) => {
      await page.locator(".verses").evaluate((el, points) => {
        const touch = (x: number, y: number) => new Touch({ identifier: 1, target: el, clientX: x, clientY: y });
        const start = touch(points.startX, points.startY);
        const end = touch(points.endX, points.endY);
        el.dispatchEvent(new TouchEvent("touchstart", { bubbles: true, touches: [start], changedTouches: [start] }));
        el.dispatchEvent(new TouchEvent("touchend", { bubbles: true, touches: [], changedTouches: [end] }));
      }, { startX, endX, startY, endY });
    };
    await swipe(250, 140, 100, 220); // rolagem vertical não muda capítulo
    await expect(page).toHaveURL(/\/John\/3/);
    await swipe(250, 120);
    await expect(page).toHaveURL(/\/John\/4/);
    await page.locator(".verse").first().waitFor();
    await swipe(120, 250);
    await expect(page).toHaveURL(/\/John\/3/);
  } finally {
    await ctx.close();
    await db.user.deleteMany({ where: { id: user.id } });
  }
});
