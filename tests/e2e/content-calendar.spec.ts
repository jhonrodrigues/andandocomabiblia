import { expect, test } from "@playwright/test";
import { adminBaseURL, db, loginAdminApi, loginApi } from "./helpers";
import { fromDateOnly } from "../../src/lib/dates";

test("calendário editorial mostra dias vazios e permite editar e remover versões @mobile", async ({ browser }, info) => {
  const date = "2105-02-08";
  const admin = await browser.newContext({ ...info.project.use, baseURL: adminBaseURL });
  const member = await browser.newContext({ baseURL: "http://localhost:3010" });
  try {
    expect(await db.dailyContent.count({ where: { date: fromDateOnly(date) } })).toBe(0);
    await loginAdminApi(admin, "admin");
    const send = (data: unknown) => admin.request.put("/api/admin/content", { data, headers: { origin: adminBaseURL } });
    expect((await send({ date, kind: "VIDEO", title: "Vídeo publicado", body: "https://youtu.be/M7lc1UVf-VE", intent: "publish" })).status()).toBe(200);
    expect((await send({ date, kind: "VIDEO", title: "Vídeo em revisão", body: "https://youtu.be/M7lc1UVf-VE", intent: "draft" })).status()).toBe(200);
    expect((await send({ date, kind: "VERSE", title: "Salmos", body: "Texto do versículo", intent: "schedule", scheduledAt: "2105-02-08T12:00:00.000Z" })).status()).toBe(200);
    const page = await admin.newPage();
    await page.goto(`/conteudo?data=${date}`);
    await expect(page.getByRole("heading", { name: "Calendário de conteúdo" })).toBeVisible();
    await expect(page.locator(".editorial-summary")).toHaveText("27 dias sem conteúdo");
    await expect(page.locator(".editorial-selected-list")).toContainText("Vídeo em revisão");
    await expect(page.locator(".editorial-selected-list")).toContainText("publicado e com rascunho");
    await expect(page.locator(".editorial-selected-list")).toContainText("agendado");
    await expect(page.locator(".editorial-selected-list")).toContainText("Nenhum conteúdo cadastrado");
    await expect(page.getByRole("region", { name: "Versículo do dia" }).getByLabel("Agendar para (horário de Brasília)")).toHaveValue("2105-02-08T09:00");
    const empty = page.getByRole("link", { name: /^9 de fevereiro de 2105.*Vídeo: vazio/ });
    await empty.click();
    await expect(page).toHaveURL(/data=2105-02-09/);
    await expect(page.locator(".editorial-selected-list")).toContainText("Nenhum conteúdo cadastrado");
    await page.goto(`/conteudo?data=${date}`);
    const video = page.getByRole("region", { name: "Vídeo do dia", exact: true });
    page.once("dialog", (dialog) => dialog.accept());
    await video.getByRole("button", { name: "Excluir rascunho", exact: true }).click();
    await expect(page.getByText("Rascunho excluído.")).toBeVisible();
    await expect(video.locator(".badge")).toHaveText("Publicado");
    expect((await db.dailyContent.findUniqueOrThrow({ where: { date_kind: { date: fromDateOnly(date), kind: "VIDEO" } } })).publishedTitle).toBe("Vídeo publicado");
    page.once("dialog", (dialog) => dialog.accept());
    await video.getByRole("button", { name: "Despublicar", exact: true }).click();
    await expect(page.getByText("Conteúdo despublicado.")).toBeVisible();
    await expect(video.locator(".badge")).toHaveText("Sem conteúdo");
    await loginApi(member, "member");
    const denied = await member.request.delete("/api/admin/content", { data: { date, kind: "VERSE", version: "draft" }, headers: { origin: "http://localhost:3010" } });
    expect(denied.status()).toBe(404);
    const deniedPortal = await member.request.delete(`${adminBaseURL}/api/admin/content`, { data: { date, kind: "VERSE", version: "draft" }, headers: { origin: adminBaseURL } });
    expect(deniedPortal.status()).toBe(401);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    if (process.env.CALENDAR_SCREENSHOTS === "1") {
      await page.goto(`/conteudo?data=${date}`);
      await page.screenshot({ path: `/tmp/jb-browser-qa/content-calendar-${info.project.name}.png` });
    }
  } finally {
    await db.dailyContent.deleteMany({ where: { date: fromDateOnly(date), kind: { in: ["VIDEO", "VERSE"] } } });
    await admin.close();
    await member.close();
  }
});
