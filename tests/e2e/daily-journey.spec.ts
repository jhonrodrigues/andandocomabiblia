import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import sharp from "sharp";
import { adminBaseURL, db, loginAdminApi, loginApi } from "./helpers";

const today = process.env.CAMPAIGN_TODAY_OVERRIDE ?? "2027-01-03";
const date = new Date(`${today}T00:00:00.000Z`);

test("jornada diária exibe somente conteúdos publicados e navega entre eles @mobile", async ({ browser }, info) => {
  const original = await db.dailyContent.findMany({ where: { date } });
  const admin = await browser.newContext({ baseURL: adminBaseURL });
  const member = await browser.newContext({ ...info.project.use, baseURL: "http://localhost:3010" });
  try {
    await loginAdminApi(admin, "admin");
    await loginApi(member, "member");
    for (const content of [
      { kind: "VERSE", title: "Salmos 23:1", body: "O Senhor é o meu pastor." },
      { kind: "VIDEO", title: "Vídeo para hoje", body: "https://youtu.be/M7lc1UVf-VE" },
      { kind: "DEVOTIONAL", title: "Reflexão para hoje", body: Array(35).fill("Uma reflexão para hoje.").join("\n\n") },
      { kind: "PRAYER", title: "Oração para hoje", body: "Senhor, guia os meus passos." },
    ]) {
      const response = await admin.request.put("/api/admin/content", { data: { ...content, date: today, intent: "publish" }, headers: { origin: adminBaseURL } });
      expect(response.ok()).toBeTruthy();
    }
    const guest = await browser.newPage({ ...info.project.use, baseURL: "http://localhost:3010" });
    try {
      const response = await guest.goto(`/devocional/compartilhado/${today}`);
      expect(response?.status()).toBe(200);
      await expect(guest.getByRole("heading", { name: "Reflexão para hoje" })).toBeVisible();
      await expect(guest.getByText("Uma reflexão para hoje.", { exact: true })).toHaveCount(35);
      await expect(guest.locator('meta[property="og:title"]')).toHaveAttribute("content", "Reflexão para hoje");
      await guest.screenshot({ path: `/tmp/opencode/devocional-${info.project.name}.png` });
      expect((await guest.goto("/devocional/compartilhado/2099-01-01"))?.status()).toBe(404);
    } finally {
      await guest.close();
    }
    const editor = await admin.newPage();
    await editor.goto(`/conteudo/${today}?etapa=VERSE`);
    const png = await sharp({ create: { width: 20, height: 30, channels: 3, background: "#42645e" } }).png().toBuffer();
    await editor.locator('input[type="file"]').setInputFiles({ name: "fundo.png", mimeType: "image/png", buffer: png });
    await expect(editor.getByRole("button", { name: "Remover imagem" })).toBeVisible();
    await editor.getByRole("button", { name: /Revisão/ }).click();
    await expect(editor.getByText("Salvo", { exact: true })).toBeVisible();
    await editor.getByRole("button", { name: "Publicar", exact: true }).click();
    await expect(editor.getByText("Já aparece para os membros.")).toBeVisible();
    const page = await member.newPage();
    await page.goto("/");
    await expect(page.getByRole("link", { name: /O Senhor é o meu pastor/ })).toBeVisible();
    const greeting = await page.locator(".welcome").boundingBox();
    const invitation = await page.locator(".daily-home").boundingBox();
    expect(greeting!.y + greeting!.height).toBeLessThanOrEqual(invitation!.y);
    await expect(page.getByRole("link", { name: "Abrir EBD" })).toHaveCSS("color", "rgb(17, 37, 50)");
    if (process.env.JOURNEY_SCREENSHOTS === "1") await page.screenshot({ path: `/tmp/jb-browser-qa/home-daily-${info.project.name}.png`, fullPage: true });
    await page.getByRole("link", { name: /O Senhor é o meu pastor/ }).click();
    await expect(page).toHaveURL(/\/devocional\/hoje$/);
    await expect(page.getByText("Salmos 23:1")).toBeVisible();
    await expect(page.getByText("1 de 4", { exact: true })).toBeVisible();
    await expect(page.locator(".daily-verse")).toHaveCSS("background-image", /data:image\/webp;base64/);
    expect((await new AxeBuilder({ page }).include(".daily-screen").analyze()).violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
    if (process.env.JOURNEY_SCREENSHOTS === "1") await page.screenshot({ path: `/tmp/jb-browser-qa/journey-verse-${info.project.name}.png` });
    if (info.project.name === "mobile") {
      await page.locator(".daily-verse").evaluate((el) => {
        const touch = (id: number, y: number) => new Touch({ identifier: id, target: el, clientX: 100 + id * 40, clientY: y });
        const first = touch(1, 450);
        const second = touch(2, 450);
        el.dispatchEvent(new TouchEvent("touchstart", { bubbles: true, touches: [first], changedTouches: [first] }));
        el.dispatchEvent(new TouchEvent("touchstart", { bubbles: true, touches: [first, second], changedTouches: [second] }));
        el.dispatchEvent(new TouchEvent("touchend", { bubbles: true, touches: [second], changedTouches: [touch(1, 300)] }));
      });
      await expect(page.getByText("1 de 4", { exact: true })).toBeVisible();
      const client = await member.newCDPSession(page);
      await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 195, y: 450 }] });
      await client.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 195, y: 290 }] });
      await expect(page.locator('.daily-stage[data-active="true"]')).toHaveCSS("transform", /matrix\(1, 0, 0, 1, 0, -/);
      await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await client.detach();
    } else {
      await page.getByRole("button", { name: /Próxima etapa/ }).click();
    }
    await expect(page.getByRole("heading", { name: "Vídeo para hoje" })).toBeVisible();
    await expect(page.locator(".video-stage iframe")).toHaveAttribute("src", /autoplay=1/);
    expect((await new AxeBuilder({ page }).include(".daily-screen").exclude("iframe").analyze()).violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
    if (process.env.JOURNEY_SCREENSHOTS === "1") await page.screenshot({ path: `/tmp/jb-browser-qa/journey-video-${info.project.name}.png` });
    await page.getByRole("button", { name: /Próxima etapa/ }).click();
    await expect(page.getByRole("heading", { name: "Reflexão para hoje" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Compartilhar no WhatsApp" })).toHaveAttribute("href", new RegExp(`devocional%2Fcompartilhado%2F${today}`));
    await expect(page.getByText("3 de 4", { exact: true })).toBeVisible();
    expect((await new AxeBuilder({ page }).include(".daily-screen").analyze()).violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
    if (process.env.JOURNEY_SCREENSHOTS === "1") await page.screenshot({ path: `/tmp/jb-browser-qa/journey-text-${info.project.name}.png` });
    if (info.project.name === "mobile") {
      const client = await member.newCDPSession(page);
      const swipe = async (from: number, to: number) => {
        await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 100, y: from }] });
        await client.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 100, y: to }] });
        await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      };
      await swipe(250, 450);
      await expect(page.getByRole("heading", { name: "Vídeo para hoje" })).toBeVisible();
      await page.getByRole("button", { name: /Próxima etapa/ }).click();
      await swipe(600, 250);
      await expect.poll(() => page.locator(".daily-text-scroll").first().evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
      await expect(page.getByText("3 de 4", { exact: true })).toBeVisible();
      await page.locator(".daily-text-scroll").first().evaluate((el) => { el.scrollTop = el.scrollHeight; });
      await swipe(600, 250);
      await expect(page.getByText("4 de 4", { exact: true })).toBeVisible();
      await client.detach();
    } else {
      await page.getByRole("button", { name: /Próxima etapa: Oração/ }).click();
    }
    await expect(page.getByRole("heading", { name: "Oração para hoje" })).toBeVisible();
    await expect(page.getByRole("button", { name: /Próxima etapa/ })).toHaveCount(0);
    expect((await new AxeBuilder({ page }).include(".daily-screen").analyze()).violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
    // Falha no registro: continua na oração, sem confirmação.
    await page.route("**/api/devotional/complete", (route) => route.fulfill({ status: 500, json: {} }));
    await page.getByRole("button", { name: "Concluir" }).click();
    await expect(page.getByText("Não foi possível registrar. Tente novamente.")).toBeVisible();
    await expect(page.getByText("4 de 4", { exact: true })).toBeVisible();
    await page.unroute("**/api/devotional/complete");
    if (info.project.name === "mobile") {
      const client = await member.newCDPSession(page);
      await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 100, y: 600 }] });
      await client.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 100, y: 250 }] });
      await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await client.detach();
    } else {
      await page.getByRole("button", { name: "Concluir" }).click();
    }
    await expect(page.getByRole("heading", { name: "Devocional de hoje concluído!" })).toBeFocused();
    await page.waitForTimeout(300); // fim da transição
    expect((await new AxeBuilder({ page }).include(".daily-screen").analyze()).violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
    if (process.env.JOURNEY_SCREENSHOTS === "1") await page.screenshot({ path: `/tmp/jb-browser-qa/journey-done-${info.project.name}.png` });
    await page.getByRole("link", { name: "Voltar ao início", exact: true }).click();
    await expect(page).toHaveURL(/\/$/);
    await admin.request.delete("/api/admin/content", { data: { date: today, kind: "PRAYER", version: "published" }, headers: { origin: adminBaseURL } });
    await page.goto("/devocional/hoje");
    await page.getByRole("button", { name: /Próxima etapa/ }).click();
    await page.getByRole("button", { name: /Próxima etapa/ }).click();
    await expect(page.getByText("3 de 3", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: /Etapa anterior/ }).click();
    await expect(page.getByRole("heading", { name: "Vídeo para hoje" })).toBeVisible();
    await expect(page.locator(".video-stage iframe")).toHaveAttribute("src", /autoplay=1/);
    await admin.request.delete("/api/admin/content", { data: { date: today, kind: "VIDEO", version: "published" }, headers: { origin: adminBaseURL } });
    await page.goto("/devocional/hoje");
    await expect(page.getByText("1 de 2", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: /Próxima etapa: Reflexão/ }).click();
    await expect(page.getByRole("heading", { name: "Reflexão para hoje" })).toBeVisible();
    await admin.request.delete("/api/admin/content", { data: { date: today, kind: "VERSE", version: "published" }, headers: { origin: adminBaseURL } });
    const videoRepublished = await admin.request.put("/api/admin/content", { data: { date: today, kind: "VIDEO", title: "Vídeo para hoje", body: "https://youtu.be/M7lc1UVf-VE", intent: "publish" }, headers: { origin: adminBaseURL } });
    expect(videoRepublished.ok()).toBeTruthy();
    await page.goto("/");
    await expect(page.getByRole("link", { name: /Vídeo para hoje/ })).toBeVisible();
    await page.getByRole("link", { name: /Vídeo para hoje/ }).click();
    await expect(page.getByRole("heading", { name: "Vídeo para hoje" })).toBeVisible();
    await expect(page.getByText("1 de 2", { exact: true })).toBeVisible();
    await admin.request.delete("/api/admin/content", { data: { date: today, kind: "VIDEO", version: "published" }, headers: { origin: adminBaseURL } });
    await page.goto("/");
    await expect(page.getByRole("link", { name: /Reflexão para hoje/ })).toBeVisible();
    await page.getByRole("link", { name: /Reflexão para hoje/ }).click();
    await expect(page.getByText("1 de 1", { exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Reflexão para hoje" })).toBeVisible();
    await admin.request.delete("/api/admin/content", { data: { date: today, kind: "DEVOTIONAL", version: "published" }, headers: { origin: adminBaseURL } });
    await page.goto("/");
    await expect(page.locator(".daily-home")).toHaveCount(0);
  } finally {
    for (const kind of ["VERSE", "VIDEO", "DEVOTIONAL", "PRAYER"] as const) {
      const before = original.find((entry) => entry.kind === kind);
      if (before) await db.dailyContent.upsert({ where: { date_kind: { date, kind } }, create: before, update: before });
      else await db.dailyContent.deleteMany({ where: { date, kind } });
    }
    await admin.close();
    await member.close();
  }
});
