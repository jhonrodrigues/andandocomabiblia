import { expect, request as pwRequest, test, type Browser } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { randomUUID } from "node:crypto";
import { copyFile, mkdir, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fromDateOnly } from "../../src/lib/dates";
import { adminBaseURL, creds, db, loginAdminUi, loginApi } from "./helpers";

test.describe.configure({ mode: "serial" });

const TODAY = process.env.CAMPAIGN_TODAY_OVERRIDE ?? "2027-01-03";
const TITLE = "Vídeo social de teste";
const SHOTS = process.env.VIDEO_SCREENSHOTS === "1";
const tag = randomUUID().slice(0, 8);
const extraUsers: string[] = [];
const assetIds: string[] = [];

async function member() {
  return db.user.findUniqueOrThrow({ where: { email: creds.member.email.toLowerCase() } });
}

async function cleanMemberVideoData() {
  const user = await member();
  await db.videoLike.deleteMany({ where: { userId: user.id } });
  await db.videoSave.deleteMany({ where: { userId: user.id } });
  await db.videoComment.deleteMany({ where: { userId: user.id } });
  await db.rateLimitHit.deleteMany({ where: { key: { startsWith: "video-comment:" } } });
}

async function publishVideo(body: string) {
  const date = fromDateOnly(TODAY);
  await db.dailyContent.deleteMany({ where: { date, kind: "VIDEO" } });
  await db.dailyContent.create({ data: { date, kind: "VIDEO", publishedTitle: TITLE, publishedBody: body, publishedAt: new Date() } });
}

test.beforeAll(async () => {
  await cleanMemberVideoData();
});

test.afterAll(async () => {
  await cleanMemberVideoData();
  await db.dailyContent.deleteMany({ where: { date: fromDateOnly(TODAY), kind: "VIDEO" } });
  await db.videoAsset.deleteMany({ where: { id: { in: assetIds } } });
  await db.user.deleteMany({ where: { id: { in: extraUsers } } });
  for (const id of assetIds) await rm(path.resolve(process.env.VIDEO_STORAGE_DIR ?? ".run/videos", `${id}.mp4`), { force: true });
  await db.$disconnect();
});

test("vídeo em tela cheia: curtir, salvar, comentar, compartilhar e excluir @mobile", async ({ browser }) => {
  await publishVideo("https://www.youtube.com/watch?v=M7lc1UVf-VE");
  const ctx = await browser.newContext({ permissions: ["clipboard-read", "clipboard-write"] });
  await loginApi(ctx, "member");
  const page = await ctx.newPage();
  page.on("dialog", (d) => void d.accept());
  await page.goto("/video");

  await expect(page.getByRole("heading", { name: TITLE })).toBeVisible();
  const rail = page.getByRole("group", { name: "Ações do vídeo" });
  await expect(rail).toBeVisible();
  const box = await page.locator(".video-viewer").boundingBox();
  const viewport = page.viewportSize()!;
  expect(box!.height).toBeGreaterThanOrEqual(viewport.height - 41); // ocupa a altura toda (desktop deixa 20px de respiro)

  // Curtir: otimista, persistente e reversível.
  const like = rail.getByRole("button", { name: "Curtir" });
  await Promise.all([page.waitForResponse((r) => r.url().includes("/api/video-social/like") && r.ok()), like.click()]);
  await expect(rail.getByRole("button", { name: "Descurtir" })).toHaveAttribute("aria-pressed", "true");
  await expect(rail.getByRole("button", { name: "Descurtir" })).toContainText("1");
  await page.reload();
  await expect(page.getByRole("button", { name: "Descurtir" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Descurtir" }).click();
  await expect(page.getByRole("button", { name: "Curtir" })).toHaveAttribute("aria-pressed", "false");

  // Salvar e rever em Vídeos salvos.
  await page.getByRole("button", { name: "Salvar vídeo" }).click();
  await expect(page.getByText("Vídeo salvo.")).toBeVisible();
  await page.goto("/video/salvos");
  await expect(page.getByRole("heading", { name: "Vídeos salvos" })).toBeVisible();
  await expect(page.getByText(TITLE)).toBeVisible();
  await page.getByRole("link", { name: "Assistir" }).click();
  await expect(page).toHaveURL(new RegExp(`/video\\?data=${TODAY}`));
  await expect(page.getByRole("button", { name: "Remover dos salvos" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Remover dos salvos" }).click();
  await expect(page.getByRole("button", { name: "Salvar vídeo" })).toHaveAttribute("aria-pressed", "false");

  // Compartilhar: sem Web Share no desktop, copia o link com a data.
  await page.evaluate(() => Object.defineProperty(navigator, "share", { value: undefined, configurable: true }));
  await page.getByRole("button", { name: "Compartilhar" }).click();
  await expect(page.getByText("Link copiado.")).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(`/video?data=${TODAY}`);

  // Comentários.
  await page.getByRole("button", { name: /Comentários \(0\)/ }).click();
  const sheet = page.getByRole("dialog", { name: /Comentários/ });
  await expect(sheet).toBeVisible();
  await expect(sheet.getByText("Ainda não há comentários")).toBeVisible();
  await expect(sheet.getByRole("button", { name: "Enviar" })).toBeDisabled();
  await sheet.getByLabel("Escreva um comentário").fill("Que palavra boa para hoje!");
  await sheet.getByRole("button", { name: "Enviar" }).click();
  await expect(sheet.locator(".video-comment")).toContainText("Que palavra boa para hoje!");
  await expect(sheet.locator(".video-comment")).toHaveCount(1);
  if (SHOTS) await page.screenshot({ path: `/tmp/jb-browser-qa/video-social-sheet-${viewport.width}.png` });
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await expect(page.getByRole("button", { name: /Comentários \(1\)/ })).toBeFocused();
  await page.reload();
  await page.getByRole("button", { name: /Comentários \(1\)/ }).click();
  await expect(page.getByRole("dialog").locator(".video-comment")).toContainText("Que palavra boa para hoje!");
  await expect(page.getByRole("dialog").getByRole("button", { name: "Denunciar" })).toHaveCount(0); // o próprio comentário só pode ser excluído
  await page.getByRole("dialog").getByRole("button", { name: "Excluir" }).click();
  await expect(page.getByRole("dialog").locator(".video-comment")).toHaveCount(0);
  await expect(page.getByRole("dialog").getByRole("heading", { name: /Comentários/ })).toContainText("0");

  // Dia sem vídeo publicado ou futuro: a API recusa.
  const future = await ctx.request.put("/api/video-social/like", { data: { date: "2999-01-01", liked: true }, headers: { origin: "http://localhost:3010" } });
  expect(future.status()).toBe(404);
  const anon = await browser.newContext();
  expect((await anon.request.put("http://localhost:3010/api/video-social/like", { data: { date: TODAY, liked: true }, headers: { origin: "http://localhost:3010" } })).status()).toBe(401);
  await anon.close();
  await ctx.close();
});

async function moderationFixture() {
  const user = await member();
  const reporters = [];
  for (let i = 0; i < 3; i++) {
    const u = await db.user.create({ data: { email: `reporter-${i}-${tag}@test.local`, name: `Denunciante ${i}`, passwordHash: "x" } });
    extraUsers.push(u.id);
    reporters.push(u.id);
  }
  const comment = await db.videoComment.create({ data: { userId: user.id, videoKey: "yt:M7lc1UVf-VE", body: "Comentário para moderar", hidden: true, hiddenAt: new Date() } });
  await db.videoCommentReport.createMany({ data: reporters.map((userId) => ({ commentId: comment.id, userId })) });
  return comment.id;
}

test("portal modera: restaura, oculta e exclui comentários; membro não acessa a moderação @mobile", async ({ browser }) => {
  await publishVideo("https://www.youtube.com/watch?v=M7lc1UVf-VE");
  const commentId = await moderationFixture();
  const adminCtx = await browser.newContext({ baseURL: adminBaseURL });
  const admin = await adminCtx.newPage();
  admin.on("dialog", (d) => void d.accept());
  await loginAdminUi(admin, "admin");
  await admin.goto("/comentarios");
  await expect(admin.getByRole("heading", { name: "Comentários do vídeo" })).toBeVisible();
  const card = admin.locator(".comment-mod", { hasText: "Comentário para moderar" });
  await expect(card).toContainText("Oculto por denúncias");
  await expect(card).toContainText("3 denúncias");

  const memberCtx = await browser.newContext();
  await loginApi(memberCtx, "member");
  const reader = await memberCtx.newPage();
  const visibleToMember = async () => {
    await reader.goto("/video");
    await reader.getByRole("button", { name: /Comentários \(/ }).click();
    const dialog = reader.getByRole("dialog");
    await expect(dialog.getByRole("heading", { name: /Comentários/ })).toBeVisible();
    await expect(dialog.getByText("Carregando comentários…")).toHaveCount(0);
    return (await dialog.locator(".video-comment", { hasText: "Comentário para moderar" }).count()) > 0;
  };
  expect(await visibleToMember()).toBe(false);

  await card.getByRole("button", { name: "Restaurar" }).click();
  await expect(admin.getByText("Comentário restaurado.")).toBeVisible();
  expect(await visibleToMember()).toBe(true);
  expect(await db.videoCommentReport.count({ where: { commentId } })).toBe(0);

  await admin.goto("/comentarios?filtro=todos");
  const all = admin.locator(".comment-mod", { hasText: "Comentário para moderar" });
  await all.getByRole("button", { name: "Ocultar" }).click();
  await expect(admin.getByText("Comentário ocultado.")).toBeVisible();
  expect(await visibleToMember()).toBe(false);

  await admin.goto("/comentarios?filtro=todos");
  await admin.locator(".comment-mod", { hasText: "Comentário para moderar" }).getByRole("button", { name: "Excluir" }).click();
  await expect(admin.getByText("Comentário excluído.")).toBeVisible();
  expect(await db.videoComment.count({ where: { id: commentId } })).toBe(0);
  const actions = (await db.auditLog.findMany({ where: { entity: "VideoComment", entityId: commentId }, orderBy: { createdAt: "asc" } })).map((l) => l.action);
  expect(actions).toEqual(["video.comment.show", "video.comment.hide", "video.comment.delete"]);

  // O membro não alcança a moderação: rota admin some no host do app e exige sessão do portal.
  const probe = await pwRequest.newContext({ baseURL: "http://localhost:3010", storageState: await memberCtx.storageState() }); // conexão nova: evita keep-alive encerrado pelo servidor de dev
  expect((await probe.get("/api/admin/video-comments/" + randomUUID())).status()).toBe(404);
  await probe.dispose();
  expect((await adminCtx.request.fetch(`${adminBaseURL}/comentarios`, { maxRedirects: 0 })).status()).toBe(200);
  await adminCtx.close();
  await memberCtx.close();
});

/** Grava um vídeo vertical sintético com o próprio Playwright (sem depender de FFmpeg instalado). */
async function recordVerticalClip(browser: Browser): Promise<string> {
  const dir = path.join(os.tmpdir(), `acb-clip-${tag}`);
  await mkdir(dir, { recursive: true });
  const ctx = await browser.newContext({ viewport: { width: 360, height: 640 }, recordVideo: { dir, size: { width: 360, height: 640 } } });
  const page = await ctx.newPage();
  await page.setContent(`<body style="margin:0;background:#112532;color:#fff;font:700 40px sans-serif;display:grid;place-items:center"><div id=n>0</div><script>let i=0;setInterval(()=>{document.getElementById('n').textContent=++i;document.body.style.background='hsl('+i*30+',60%,30%)'},200)</script></body>`);
  await page.waitForTimeout(3500);
  const file = await page.video()!.path();
  await ctx.close();
  return file;
}

test("player próprio: toque pausa, duplo toque curte, barra de progresso busca @mobile", async ({ browser }, info) => {
  const clip = await recordVerticalClip(browser);
  const id = randomUUID();
  assetIds.push(id);
  const root = path.resolve(process.env.VIDEO_STORAGE_DIR ?? ".run/videos");
  await mkdir(root, { recursive: true });
  await copyFile(clip, path.join(root, `${id}.mp4`));
  await db.videoAsset.create({ data: { id, date: fromDateOnly(TODAY), createdById: (await member()).id, status: "READY", inputBytes: 1n, duration: 3.5 } });
  await publishVideo(`local:${id}`);

  const ctx = await browser.newContext(info.project.use);
  await loginApi(ctx, "member");
  const page = await ctx.newPage();
  await page.goto("/video");
  await page.getByRole("button", { name: `Reproduzir ${TITLE}` }).click();
  const video = page.locator("video");
  await expect(video).toBeVisible();
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.readyState >= 2 && !v.paused && v.currentTime > 0), { timeout: 15_000 }).toBe(true);
  await expect(video).toHaveAttribute("data-fit", "cover"); // vertical preenche a tela
  if (SHOTS) await page.screenshot({ path: `/tmp/jb-browser-qa/video-local-${page.viewportSize()!.width}.png` });

  // Um toque pausa; outro retoma.
  await page.getByRole("button", { name: "Pausar vídeo" }).click();
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.paused)).toBe(true);
  await expect(page.getByRole("button", { name: "Retomar vídeo" })).toBeVisible();
  if (SHOTS) await page.screenshot({ path: `/tmp/jb-browser-qa/video-local-paused-${page.viewportSize()!.width}.png` });
  await page.getByRole("button", { name: "Retomar vídeo" }).click();
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.paused)).toBe(false);

  // Dois toques seguidos curtem e não alteram a reprodução.
  await page.getByRole("button", { name: "Pausar vídeo" }).dblclick();
  await expect(page.getByRole("button", { name: "Descurtir" })).toHaveAttribute("aria-pressed", "true");
  expect(await video.evaluate((v: HTMLVideoElement) => v.paused)).toBe(false);

  // Barra de progresso acessível.
  const bar = page.getByRole("slider", { name: "Posição do vídeo" });
  await bar.focus();
  await bar.fill("0");
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeLessThan(1.5);

  // O vídeo é preparado enquanto o versículo está aberto, mas só toca na etapa ativa.
  const day = fromDateOnly(TODAY);
  const beforeVerse = await db.dailyContent.findUnique({ where: { date_kind: { date: day, kind: "VERSE" } } });
  const beforeDevotional = await db.dailyContent.findUnique({ where: { date_kind: { date: day, kind: "DEVOTIONAL" } } });
  try {
    await db.dailyContent.upsert({ where: { date_kind: { date: day, kind: "VERSE" } }, create: { date: day, kind: "VERSE", publishedTitle: "Versículo de teste", publishedBody: "Texto de teste", publishedAt: new Date() }, update: { publishedTitle: "Versículo de teste", publishedBody: "Texto de teste", publishedAt: new Date() } });
    await db.dailyContent.upsert({ where: { date_kind: { date: day, kind: "DEVOTIONAL" } }, create: { date: day, kind: "DEVOTIONAL", publishedTitle: "Reflexão de teste", publishedBody: Array(35).fill("Uma reflexão para hoje.").join("\n\n"), publishedAt: new Date() }, update: { publishedTitle: "Reflexão de teste", publishedBody: Array(35).fill("Uma reflexão para hoje.").join("\n\n"), publishedAt: new Date() } });
    await page.goto("/devocional/hoje");
    await expect(page.locator(".daily-immersive")).toHaveCSS("touch-action", "pan-x pinch-zoom");
    await expect(page.locator(".daily-verse-copy")).toHaveCSS("touch-action", "pan-y pinch-zoom");
    if (process.env.VIDEO_SCREENSHOTS === "1" && info.project.name === "desktop") await page.screenshot({ path: "/tmp/jb-browser-qa/daily-motion-desktop.png" });
    const dailyVideo = page.locator(".daily-screen video");
    await expect(dailyVideo).toHaveAttribute("preload", "metadata");
    await expect.poll(() => dailyVideo.evaluate((v: HTMLVideoElement) => v.readyState >= 1 && v.paused), { timeout: 15_000 }).toBe(true);
    expect((await new AxeBuilder({ page }).include(".daily-screen").analyze()).violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
    if (info.project.name === "mobile") {
      const client = await ctx.newCDPSession(page);
      await page.emulateMedia({ reducedMotion: "reduce" });
      await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 195, y: 450 }] });
      await client.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 195, y: 290 }] });
      await expect(page.locator('.daily-stage[data-active="true"]')).toHaveCSS("transform", "none");
      await client.send("Input.dispatchTouchEvent", { type: "touchCancel", touchPoints: [] });
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 195, y: 450 }] });
      await client.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 195, y: 290 }] });
      await expect(page.locator('.daily-stage[data-active="true"]')).toHaveCSS("transform", /matrix\(1, 0, 0, 1, 0, -/);
      await client.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 195, y: 530 }] });
      await expect(page.locator('.daily-stage[data-active="true"]')).toHaveCSS("transform", "matrix(1, 0, 0, 1, 0, 0)");
      await client.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 195, y: 290 }] });
      expect(await dailyVideo.evaluate((v: HTMLVideoElement) => v.paused)).toBe(true);
      if (process.env.VIDEO_SCREENSHOTS === "1") await page.screenshot({ path: "/tmp/jb-browser-qa/daily-motion-mobile.png" });
      await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await client.detach();
    } else await page.getByRole("button", { name: /Próxima etapa: Vídeo/ }).click();
    await expect(dailyVideo).toBeVisible();
    await expect.poll(() => dailyVideo.evaluate((v: HTMLVideoElement) => v.readyState >= 2 && !v.paused && v.currentTime > 0), { timeout: 15_000 }).toBe(true);
    expect((await new AxeBuilder({ page }).include(".daily-screen").analyze()).violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
    if (info.project.name === "mobile") {
      const client = await ctx.newCDPSession(page);
      await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 100, y: 450 }] });
      await client.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 100, y: 290 }] });
      await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await client.detach();
    } else await page.getByRole("button", { name: /Próxima etapa: Reflexão/ }).click();
    await expect(page.getByRole("heading", { name: "Reflexão de teste" })).toBeVisible();
    await expect.poll(() => dailyVideo.evaluate((v: HTMLVideoElement) => v.paused)).toBe(true);
    expect((await new AxeBuilder({ page }).include(".daily-screen").analyze()).violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
    if (info.project.name === "mobile") {
      const client = await ctx.newCDPSession(page);
      await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 100, y: 600 }] });
      await client.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 100, y: 250 }] });
      await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await expect.poll(() => page.locator(".daily-text-scroll").evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
      await page.locator(".daily-text-scroll").evaluate((el) => { el.scrollTop = 300; });
      await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 100, y: 300 }] });
      await client.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 100, y: 450 }] });
      await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await client.detach();
      await expect(page.getByRole("heading", { name: "Reflexão de teste" })).toBeVisible();
    }
    await page.getByRole("button", { name: /Etapa anterior: Vídeo/ }).click();
    await expect.poll(() => dailyVideo.evaluate((v: HTMLVideoElement) => !v.paused)).toBe(true);
    await page.getByRole("button", { name: /Etapa anterior/ }).click();
    await expect.poll(() => dailyVideo.evaluate((v: HTMLVideoElement) => v.paused)).toBe(true);
    await page.getByRole("link", { name: "Fechar devocional e voltar ao início" }).click();
    await expect(page.locator(".daily-screen video")).toHaveCount(0);
  } finally {
    if (beforeVerse) await db.dailyContent.upsert({ where: { date_kind: { date: day, kind: "VERSE" } }, create: beforeVerse, update: beforeVerse });
    else await db.dailyContent.deleteMany({ where: { date: day, kind: "VERSE" } });
    if (beforeDevotional) await db.dailyContent.upsert({ where: { date_kind: { date: day, kind: "DEVOTIONAL" } }, create: beforeDevotional, update: beforeDevotional });
    else await db.dailyContent.deleteMany({ where: { date: day, kind: "DEVOTIONAL" } });
  }
  await ctx.close();

  // Simula bloqueio do navegador para ambas as tentativas automáticas.
  const restricted = await browser.newContext();
  await restricted.addInitScript(() => {
    const originalPlay = HTMLMediaElement.prototype.play;
    let allowed = false;
    document.addEventListener("pointerdown", (event) => {
      if ((event.target as Element).closest(".video-autoplay-blocked")) allowed = true;
    });
    HTMLMediaElement.prototype.play = function () {
      if (!allowed) return Promise.reject(new DOMException("Reprodução bloqueada", "NotAllowedError"));
      return originalPlay.call(this);
    };
  });
  await loginApi(restricted, "member");
  const blockedPage = await restricted.newPage();
  await blockedPage.goto("/devocional/hoje");
  if (await blockedPage.locator(".daily-verse").count()) await blockedPage.getByRole("button", { name: /Próxima etapa: Vídeo/ }).click();
  await blockedPage.getByRole("button", { name: "Toque para reproduzir o vídeo" }).click();
  await expect.poll(() => blockedPage.locator(".daily-screen video").evaluate((v: HTMLVideoElement) => !v.paused && v.currentTime > 0), { timeout: 15_000 }).toBe(true);
  await restricted.close();
});
