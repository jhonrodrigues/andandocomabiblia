import { expect, test } from "@playwright/test";
import { creds, db, loginAdminUi } from "./helpers";
import { createHash, randomBytes } from "node:crypto";

test("boas-vindas oferece o app no Android e mantém o navegador @mobile", async ({ page, isMobile }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/boas-vindas$/);
  const app = page.getByRole("link", { name: "Abrir no aplicativo" });
  if (isMobile) await expect(app).toHaveAttribute("href", /^intent:/);
  else await expect(app).toHaveCount(0);
  await page.getByRole("link", { name: /^Entrar ou criar cadastro/ }).click();
  await expect(page).toHaveURL(/\/entrar$/);
  await page.getByRole("link", { name: "Ainda não tenho cadastro" }).click();
  await expect(page.getByRole("button", { name: "Criar cadastro" })).toBeVisible();
});

test("Início anuncia o app nativo uma vez no Android @mobile", async ({ page, isMobile }) => {
  // Sessão própria: o helper marca o convite como visto.
  const user = await db.user.findUniqueOrThrow({ where: { email: creds.member.email.toLowerCase() } });
  const token = randomBytes(32).toString("base64url");
  await db.session.create({ data: { userId: user.id, tokenHash: createHash("sha256").update(token).digest("hex"), surface: "MEMBER", expiresAt: new Date(Date.now() + 3600_000) } });
  await page.context().addCookies([{ name: "acb_session", value: token, url: "http://localhost:3010", httpOnly: true, sameSite: "Lax" }]);
  await page.goto("/");
  const title = page.getByRole("heading", { name: "O app para Android chegou!" });
  if (!isMobile) {
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    return expect(title).toHaveCount(0);
  }
  await expect(title).toBeVisible();
  await expect(page.getByRole("link", { name: "Abrir no aplicativo" })).toHaveAttribute("href", /^intent:/);
  await page.screenshot({ path: "test-results/app-prompt.png" });
  await page.getByRole("button", { name: "Agora não" }).click();
  await expect(title).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(title).toHaveCount(0);
});

test("painel escolhe aparelho e pessoas do aviso", async ({ page }) => {
  const name = `Pessoa Push ${Date.now()}`;
  const user = await db.user.create({ data: { email: `push-${Date.now()}@test.local`, name, passwordHash: "x", pushPreference: { create: { enabled: true } }, pushSubscriptions: { create: { endpoint: `https://push.test/${Date.now()}`, p256dh: "k", auth: "a", userAgent: "okhttp/4" } } } });
  try {
    await loginAdminUi(page, "admin");
    await page.goto(`${process.env.ADMIN_URL ?? "http://admin.localhost:3010"}/notificacoes`);
    await page.getByLabel("Escolher pessoas específicas").check();
    await page.getByLabel("Buscar pelo nome").fill(name);
    await page.getByRole("button", { name: new RegExp(`^${name}`) }).click();
    await expect(page.getByRole("button", { name: `Remover ${name}` })).toBeVisible();
    await expect(page.getByText("Vai para 1 aparelho(s)")).toBeVisible();
    await page.screenshot({ path: "test-results/push-admin.png", fullPage: true });
    await page.getByRole("combobox", { name: /^Aparelhos/ }).selectOption("IOS");
    await expect(page.getByText("Vai para 0 aparelho(s)")).toBeVisible();
  } finally {
    await db.user.delete({ where: { id: user.id } });
  }
});
