import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { adminBaseURL, db, loginAdminUi } from "./helpers";

// Equipe escala, pastor escreve e envia, equipe aprova.
const TAG = `e2e-pastor-${Date.now()}`;
const date = new Date(Date.UTC(2800 + (Date.now() % 90), 4, 10)).toISOString().slice(0, 10);
const day = new Date(`${date}T00:00:00Z`);
const assetId = randomUUID();
const shots = process.env.STUDIO_SCREENSHOTS;
let pastorId = "";

/** Espera a entrada da etapa terminar: durante o fade o contraste medido não é o real. */
async function axe(page: Page) {
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => null))));
  expect((await new AxeBuilder({ page }).include(".studio").analyze()).violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
}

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
  await db.videoAsset.deleteMany({ where });
  await db.user.deleteMany({ where: { id: pastorId } });
});

test("pastor: escala, envio e aprovação @mobile", async ({ browser, page }, info) => {
  test.setTimeout(120_000);
  await loginAdminUi(page, "admin");
  await page.goto(`${adminBaseURL}/conteudo?data=${date}`);
  await page.getByLabel(/^Responsável em/).selectOption({ label: TAG });
  await page.getByRole("button", { name: "Salvar responsável" }).click();
  await expect(page.getByText("Pastor definido.")).toBeVisible();

  const ctx = await browser.newContext({ ...info.project.use });
  await portalSession(ctx, pastorId);
  const p = await ctx.newPage();
  await p.goto(`${adminBaseURL}/`);
  await expect(p).toHaveURL(/\/meus-dias$/);
  await expect(p.getByRole("link", { name: "Conteúdo diário" })).toHaveCount(0);
  await p.goto(`${adminBaseURL}/conteudo`);
  await expect(p).toHaveURL(/\/meus-dias$/);
  const forbidden = await ctx.request.put(`${adminBaseURL}/api/admin/content`, { headers: { Origin: adminBaseURL }, data: { date, kind: "PRAYER", title: "X", body: "Y", intent: "publish" } });
  expect(forbidden.status()).toBe(403);

  const forbiddenPublish = await ctx.request.post(`${adminBaseURL}/api/admin/content/publish`, { headers: { Origin: adminBaseURL }, data: { date } });
  expect(forbiddenPublish.status()).toBe(403);

  await p.getByRole("link", { name: /^Abrir .+ de 2\d{3}$/ }).click();
  await expect(p.getByRole("heading", { name: "Qual palavra Deus colocou no seu coração?" })).toBeVisible();
  const next = p.getByRole("button", { name: "Continuar" });
  const steps = p.getByRole("navigation", { name: "Etapas" });
  await expect(next).toBeDisabled();
  await expect(steps.getByRole("button", { name: /Vídeo/ })).toBeDisabled();
  await axe(p);
  await p.getByLabel("Versão").selectOption("ARA");
  await p.getByLabel("Livro").selectOption({ label: "Gênesis" });
  await p.getByLabel("Capítulo").selectOption("1");
  await p.getByRole("combobox", { name: "Versículo", exact: true }).selectOption("1");
  await expect(p.locator(".studio-verse figcaption")).toHaveText("Gênesis 1:1 · ARA");
  if (shots) await p.screenshot({ path: `${shots}/versiculo-${info.project.name}.png` });
  await next.click();

  // Vídeo: um arquivo enviado segue em preparo e não impede as próximas etapas.
  await expect(p.getByRole("heading", { name: "Agora, fale com a igreja" })).toBeFocused();
  await p.getByLabel("Título do vídeo").fill("Uma palavra");
  await p.route("**/api/admin/video/upload?*", async (r) => {
    await db.videoAsset.create({ data: { id: assetId, date: day, createdById: pastorId, status: "PROCESSING", leaseToken: "e2e", inputBytes: 1n } });
    await r.fulfill({ status: 202, json: { id: assetId, status: "PROCESSING" } });
  });
  await p.locator('input[type="file"]').setInputFiles({ name: "video.mp4", mimeType: "video/mp4", buffer: Buffer.from("x") });
  await expect(p.getByText("Vídeo recebido. Estamos preparando, pode continuar.")).toBeVisible();
  if (shots) await p.screenshot({ path: `${shots}/video-${info.project.name}.png` });
  await axe(p);
  await next.click();

  await p.getByLabel("Título da reflexão").fill("Graça que basta");
  await expect(next).toBeDisabled();
  await p.getByLabel("Texto da reflexão").fill("A graça nos sustenta.");
  await expect(p.getByText("Salvo", { exact: true })).toBeVisible();
  await axe(p);

  if (shots) await p.screenshot({ path: `${shots}/reflexao-${info.project.name}.png` });
  // Sair e voltar retoma na primeira etapa pendente.
  await p.getByRole("button", { name: "← Sair" }).click();
  await expect(p).toHaveURL(/\/meus-dias$/);
  await p.goto(`${adminBaseURL}/meus-dias/${date}`);
  await expect(p.getByRole("heading", { name: "Como vamos orar juntos?" })).toBeVisible();
  await p.getByLabel("Título da oração").fill("Oração da graça");
  await p.getByLabel("Texto da oração").fill("Senhor, obrigado pela tua graça.");
  await p.getByRole("button", { name: "Revisar" }).click();

  const send = p.getByRole("button", { name: "Enviar para aprovação" });
  await expect(p.getByText("Falta só o vídeo ficar pronto.")).toBeVisible();
  await expect(send).toBeDisabled();
  await db.videoAsset.update({ where: { id: assetId }, data: { status: "READY" } });
  await expect(send).toBeEnabled({ timeout: 10_000 });
  await axe(p);
  if (shots) await p.screenshot({ path: `${shots}/revisao-${info.project.name}.png` });
  await p.getByRole("button", { name: "Ver como o membro" }).click();
  await expect(p.getByText("1 de 4", { exact: true })).toBeVisible();
  await p.getByRole("button", { name: "Fechar prévia" }).click();
  await send.click();
  await expect(p.getByRole("heading", { name: "Enviado!" })).toBeVisible();
  await expect(p.getByRole("button", { name: "Retirar para corrigir" })).toBeVisible();
  await expect(p.getByRole("button", { name: /^Editar/ })).toHaveCount(0);
  if (shots) await p.screenshot({ path: `${shots}/enviado-${info.project.name}.png` });

  await page.goto(`${adminBaseURL}/conteudo`);
  await page.getByRole("region", { name: "Aguardando aprovação" }).getByRole("link", { name: new RegExp(TAG) }).click();
  await page.getByRole("link", { name: "Abrir e revisar" }).click();
  await page.getByRole("button", { name: "Aprovar e publicar" }).click();
  await expect(page.getByRole("heading", { name: "Publicado" })).toBeVisible();
  await expect(page.getByText(/^Aparece para os membros em/)).toBeVisible();
  await p.reload();
  await expect(p.getByRole("heading", { name: "Aprovado" })).toBeVisible();
  expect(await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  await ctx.close();
});
