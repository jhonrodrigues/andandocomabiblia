import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { randomUUID } from "node:crypto";
import { fromDateOnly } from "../../src/lib/dates";
import { db, memberSession } from "./helpers";

const TODAY = process.env.CAMPAIGN_TODAY_OVERRIDE ?? "2027-01-03";
const VIDEO = { date: fromDateOnly(TODAY), kind: "VIDEO" as const };
const ids: string[] = [];
async function person(name: string) {
  const user = await db.user.create({ data: { email: `${randomUUID()}@test.local`, name, passwordHash: "x" } });
  ids.push(user.id);
  return user.id;
}

test.afterAll(async () => {
  await db.user.deleteMany({ where: { id: { in: ids } } });
  await db.dailyContent.deleteMany({ where: VIDEO });
  await db.$disconnect();
});

test("política, suporte e exclusão de conta abrem sem login @mobile", async ({ page }) => {
  for (const [path, title] of [["/privacidade", "Política de privacidade"], ["/suporte", "Suporte"], ["/excluir-conta", "Excluir conta"]]) {
    await page.goto(path);
    await expect(page).toHaveURL(new RegExp(`${path}$`));
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  }
  await expect(page.getByRole("link", { name: "Entrar para excluir" })).toBeVisible();
});

test("bloqueia e desbloqueia uma pessoa, depois exclui a própria conta @mobile", async ({ browser }) => {
  const [me, other] = [await person("Quem Bloqueia"), await person("Pessoa Bloqueada")];
  await db.dailyContent.deleteMany({ where: VIDEO });
  await db.dailyContent.create({ data: { ...VIDEO, publishedTitle: "Vídeo do bloqueio", publishedBody: "https://www.youtube.com/watch?v=M7lc1UVf-VE", publishedAt: new Date() } });
  await db.videoComment.create({ data: { userId: other, videoKey: "yt:M7lc1UVf-VE", body: "Comentário indesejado" } });
  const ctx = await browser.newContext();
  await memberSession(ctx, me);
  const page = await ctx.newPage();
  page.on("dialog", (d) => void d.accept());

  await page.goto("/video");
  await page.getByRole("button", { name: /Comentários \(1\)/ }).click();
  const sheet = page.getByRole("dialog", { name: /Comentários/ });
  await expect(sheet.getByText("Comentário indesejado")).toBeVisible();
  await sheet.getByRole("button", { name: "Bloquear" }).click();
  await expect(sheet.getByText("Ainda não há comentários")).toBeVisible();

  await page.goto("/perfil");
  await page.getByRole("link", { name: /Pessoas bloqueadas/ }).click();
  await page.getByRole("button", { name: "Desbloquear Pessoa B." }).click();
  await expect(page.getByText("Você não bloqueou ninguém.")).toBeVisible();

  await page.goto("/perfil");
  await page.getByRole("link", { name: /Excluir conta/ }).click();
  const button = page.getByRole("button", { name: "Excluir minha conta" });
  await expect(button).toBeDisabled();
  await page.getByLabel("Para confirmar, digite EXCLUIR").fill("excluir");
  await button.click();
  await expect(page).toHaveURL(/\/boas-vindas$/);
  expect(await db.user.count({ where: { id: me } })).toBe(0);
  expect((await ctx.request.get("/api/me")).status()).toBe(401);
  await ctx.close();
});
