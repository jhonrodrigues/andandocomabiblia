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
    await expect(page.getByRole("link", { name: "Abrir Bíblia" })).toBeVisible();
    await page.goto("/biblia/ler/John/3");
    await page.locator(".verse").first().waitFor();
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
  } finally {
    await ctx.close();
    await db.user.deleteMany({ where: { id: user.id } });
  }
});
