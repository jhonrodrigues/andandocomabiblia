import { expect, test } from "@playwright/test";
import { rm } from "node:fs/promises";
import path from "node:path";
import { fromDateOnly } from "../../src/lib/dates";
import type { BrowserContext } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { hashPassword } from "../../src/modules/accounts/password";
import { adminBaseURL, db, loginApi } from "./helpers";

async function videoAdmin(ctx: BrowserContext) {
  const email = `video-admin-${randomUUID()}@test.local`;
  const password = "senha-video-teste-123";
  const user = await db.user.create({ data: { email, name: "Admin teste", passwordHash: await hashPassword(password), roles: ["MEMBER", "ADMIN"] } });
  const response = await ctx.request.post(`${adminBaseURL}/api/admin/auth/login`, { data: { email, password }, headers: { origin: adminBaseURL } });
  expect(response.status()).toBe(200);
  return user.id;
}

test("upload exige equipe, recebe arquivo acima de 10 MB e sinaliza falha sem publicar", async ({ browser }) => {
  const date = "2102-09-11";
  const idList: string[] = [];
  const admin = await browser.newContext({ baseURL: adminBaseURL });
  const member = await browser.newContext({ baseURL: "http://localhost:3010" });
  let actorId = "";
  try {
    expect((await admin.request.post(`/api/admin/video/upload?date=${date}`, { data: Buffer.from("x"), headers: { origin: adminBaseURL } })).status()).toBe(401);
    await loginApi(member, "member");
    expect((await member.request.post(`/api/admin/video/upload?date=${date}`, { data: Buffer.from("x"), headers: { origin: "http://localhost:3010" } })).status()).toBe(401);
    actorId = await videoAdmin(admin);
    const body = Buffer.alloc(11 * 1024 * 1024, 1); // arquivo inválido e inofensivo, maior que o limite padrão do Proxy
    const res = await admin.request.post(`/api/admin/video/upload?date=${date}`, { data: body, headers: { origin: adminBaseURL, "content-type": "application/octet-stream" } });
    expect(res.status()).toBe(202);
    const { id } = await res.json();
    idList.push(id);
    expect((await db.videoAsset.findUniqueOrThrow({ where: { id } })).inputBytes).toBe(BigInt(body.length));
    await expect.poll(async () => (await (await admin.request.get(`/api/admin/video/${id}`)).json()).status, { timeout: 30_000 }).toBe("FAILED");
    const status = await (await admin.request.get(`/api/admin/video/${id}`)).json();
    expect(status.error).toContain("vídeo");
    expect((await member.request.get(`/api/video/${id}`)).status()).toBe(404);
    expect((await member.request.get(`/api/admin/video/${id}/preview`)).status()).toBe(404);
  } finally {
    await db.videoAsset.deleteMany({ where: { id: { in: idList } } });
    if (actorId) await db.user.deleteMany({ where: { id: actorId } });
    await admin.close();
    await member.close();
  }
});

test("upload e reprodução reais de vídeo próprio @mobile", async ({ browser }) => {
  test.skip(process.env.VIDEO_REAL_FFMPEG_TEST !== "1", "Requer FFmpeg e vídeo sintético locais.");
  test.setTimeout(100_000);
  const date = "2102-10-16";
  const admin = await browser.newContext({ baseURL: adminBaseURL });
  const member = await browser.newContext({ baseURL: "http://localhost:3010", viewport: { width: 390, height: 844 } });
  let id = "";
  let actorId = "";
  try {
    expect(await db.dailyContent.findUnique({ where: { date_kind: { date: fromDateOnly(date), kind: "VIDEO" } } })).toBeNull();
    expect(await db.videoAsset.count({ where: { date: fromDateOnly(date) } })).toBe(0);
    actorId = await videoAdmin(admin);
    const page = await admin.newPage();
    await page.goto(`/conteudo?data=${date}`);
    await page.locator("#daily-video").getByLabel("Título").fill("Vídeo próprio de teste");
    await page.getByLabel("Enviar vídeo do servidor").setInputFiles("/tmp/opencode/video-sample.mp4");
    const response = page.waitForResponse((r) => r.url().includes("/api/admin/video/upload") && r.request().method() === "POST");
    await page.getByRole("button", { name: "Enviar vídeo", exact: true }).click();
    const upload = await response;
    expect(upload.status()).toBe(202);
    id = (await (await admin.request.get(`/api/admin/video?date=${date}`)).json()).asset.id;
    await expect(page.getByText("Vídeo convertido e pronto para prévia.")).toBeVisible({ timeout: 60_000 });
    await expect(page.locator(`video[src='/api/admin/video/${id}/preview']`)).toBeVisible();
    await page.getByRole("button", { name: "Usar este vídeo" }).click();
    await page.locator("#daily-video").getByRole("button", { name: "Salvar rascunho" }).click();
    await expect(page.getByText("Rascunho salvo.")).toBeVisible();
    await loginApi(member, "member");
    expect((await member.request.get(`/api/video/${id}`)).status()).toBe(404);
    await expect(page.getByRole("region", { name: "Vídeo do dia", exact: true }).locator(".badge")).toHaveText("Rascunho");
    await page.locator("#daily-video").getByRole("button", { name: "Publicar" }).click();
    await expect(page.getByText("Conteúdo publicado.")).toBeVisible();
    const partial = await member.request.get(`/api/video/${id}`, { headers: { range: "bytes=0-15" } });
    expect(partial.status()).toBe(206);
    expect(partial.headers()["content-type"]).toBe("video/mp4");
    expect((await partial.body()).length).toBe(16);
    const memberPage = await member.newPage();
    await memberPage.goto("/video");
    await expect(memberPage.getByRole("heading", { name: "Vídeo próprio de teste" })).toBeVisible();
    await memberPage.getByRole("button", { name: "Reproduzir Vídeo próprio de teste" }).click();
    const video = memberPage.locator("video");
    await expect(video).toBeVisible();
    await expect.poll(() => video.evaluate((el: HTMLVideoElement) => el.readyState), { timeout: 20_000 }).toBeGreaterThanOrEqual(2);
    if (process.env.VIDEO_UPLOAD_SCREENSHOTS === "1") {
      await memberPage.screenshot({ path: "/tmp/jb-browser-qa/video-own-member-mobile.png" });
      await memberPage.setViewportSize({ width: 1440, height: 900 });
      await memberPage.screenshot({ path: "/tmp/jb-browser-qa/video-own-member-desktop.png" });
    }
  } finally {
    if (id) {
      await db.dailyContent.deleteMany({ where: { date: fromDateOnly(date), kind: "VIDEO", OR: [{ publishedBody: `local:${id}` }, { draftBody: `local:${id}` }] } });
      await db.videoAsset.deleteMany({ where: { id } });
      if (process.env.VIDEO_STORAGE_DIR) await rm(path.join(process.env.VIDEO_STORAGE_DIR, `${id}.mp4`), { force: true });
    }
    if (actorId) await db.user.deleteMany({ where: { id: actorId } });
    await admin.close();
    await member.close();
  }
});

test("painel mostra falha de arquivo inválido e mantém opção de tentar novamente", async ({ browser }) => {
  const date = "2102-10-14";
  const ctx = await browser.newContext({ baseURL: adminBaseURL, viewport: { width: 390, height: 844 } });
  let id = "";
  let actorId = "";
  try {
    actorId = await videoAdmin(ctx);
    const page = await ctx.newPage();
    await page.goto(`/conteudo?data=${date}`);
    await page.getByLabel("Enviar vídeo do servidor").setInputFiles({ name: "teste.mp4", mimeType: "video/mp4", buffer: Buffer.from("não é um vídeo") });
    const response = page.waitForResponse((r) => r.url().includes("/api/admin/video/upload") && r.request().method() === "POST");
    await page.getByRole("button", { name: "Enviar vídeo", exact: true }).click();
    const uploaded = await response;
    expect(uploaded.status()).toBe(202);
    id = (await uploaded.json()).id;
    await expect(page.getByRole("alert").filter({ hasText: "vídeo" })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole("button", { name: "Enviar vídeo", exact: true })).toBeEnabled();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    if (process.env.VIDEO_UPLOAD_SCREENSHOTS === "1") {
      for (const [name, viewport] of [["mobile", { width: 390, height: 844 }], ["desktop", { width: 1440, height: 900 }]] as const) {
        await page.setViewportSize(viewport);
        await page.getByRole("region", { name: "Vídeo do dia" }).scrollIntoViewIfNeeded();
        await page.screenshot({ path: `/tmp/jb-browser-qa/video-upload-${name}.png` });
      }
    }
  } finally {
    if (id) await db.videoAsset.deleteMany({ where: { id } });
    if (actorId) await db.user.deleteMany({ where: { id: actorId } });
    await ctx.close();
  }
});
