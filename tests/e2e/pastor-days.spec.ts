import { expect, test, type BrowserContext } from "@playwright/test";
import { createHash, randomBytes } from "node:crypto";
import { adminBaseURL, db, loginAdminUi } from "./helpers";

// Equipe escala, pastor escreve e envia, equipe aprova.
const TAG = `e2e-pastor-${Date.now()}`;
const date = new Date(Date.UTC(2800 + (Date.now() % 90), 4, 10)).toISOString().slice(0, 10);
let pastorId = "";

async function portalSession(ctx: BrowserContext, userId: string) {
  const token = randomBytes(32).toString("base64url");
  await db.session.create({ data: { userId, tokenHash: createHash("sha256").update(token).digest("hex"), surface: "ADMIN", expiresAt: new Date(Date.now() + 3600_000) } });
  await ctx.addCookies([{ name: "acb_admin_session", value: token, url: adminBaseURL, httpOnly: true, sameSite: "Lax" }]);
}

test.beforeAll(async () => {
  pastorId = (await db.user.create({ data: { email: `${TAG}@test.local`, name: TAG, passwordHash: "x", roles: ["MEMBER", "PASTOR"] } })).id;
});
test.afterAll(async () => {
  const where = { date: new Date(`${date}T00:00:00Z`) };
  await db.pastorDay.deleteMany({ where });
  await db.dailyContent.deleteMany({ where });
  await db.user.deleteMany({ where: { id: pastorId } });
});

test("pastor: escala, envio e aprovação @mobile", async ({ browser, page }) => {
  await loginAdminUi(page, "admin");
  await page.goto(`${adminBaseURL}/conteudo?data=${date}`);
  await page.getByLabel(/^Responsável em/).selectOption({ label: TAG });
  await page.getByRole("button", { name: "Salvar responsável" }).click();
  await expect(page.getByText("Pastor definido.")).toBeVisible();

  const ctx = await browser.newContext();
  await portalSession(ctx, pastorId);
  const p = await ctx.newPage();
  await p.goto(`${adminBaseURL}/`);
  await expect(p).toHaveURL(/\/meus-dias$/);
  await expect(p.getByRole("link", { name: "Conteúdo diário" })).toHaveCount(0);
  await p.goto(`${adminBaseURL}/conteudo`);
  await expect(p).toHaveURL(/\/meus-dias$/);
  const forbidden = await ctx.request.put(`${adminBaseURL}/api/admin/content`, { headers: { Origin: adminBaseURL }, data: { date, kind: "PRAYER", title: "X", body: "Y", intent: "publish" } });
  expect(forbidden.status()).toBe(403);

  await p.getByRole("link", { name: /^Abrir .+ de 2\d{3}$/ }).click();
  const devotional = p.getByRole("region", { name: "Devocional", exact: true });
  await expect(devotional.getByRole("button", { name: "Publicar" })).toHaveCount(0);
  await devotional.getByLabel("Título").fill("Graça que basta");
  await devotional.getByLabel("Reflexão do dia").fill("A graça nos sustenta.");
  await devotional.getByRole("button", { name: "Salvar rascunho" }).click();
  await expect(p.getByText("Rascunho salvo.")).toBeVisible();
  await p.getByRole("button", { name: "Enviar para aprovação" }).click();
  await expect(p.getByRole("button", { name: "Retirar da aprovação" })).toBeVisible();
  await expect(devotional.getByLabel("Título")).toHaveCount(0);
  await expect(p.getByText("A graça nos sustenta.")).toBeVisible();

  await page.goto(`${adminBaseURL}/conteudo`);
  await page.getByRole("region", { name: "Aguardando aprovação" }).getByRole("link", { name: new RegExp(TAG) }).click();
  await page.getByRole("button", { name: "Aprovar", exact: true }).click();
  await expect(page.getByText("Conteúdo aprovado.")).toBeVisible();
  await p.reload();
  await expect(p.getByText("Aprovado pela equipe.")).toBeVisible();
  await ctx.close();
});
