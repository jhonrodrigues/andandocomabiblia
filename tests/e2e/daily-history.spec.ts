import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { creds, db, loginApi } from "./helpers";

const today = process.env.CAMPAIGN_TODAY_OVERRIDE ?? "2027-01-03";
const pastDate = new Date("2019-04-02T00:00:00.000Z");

test("rever devocional anterior não registra conclusão @mobile", async ({ page, context }) => {
  const user = await db.user.findUniqueOrThrow({ where: { email: creds.member.email.toLowerCase() } });
  const completions = () => db.devotionalCompletion.count({ where: { userId: user.id } });
  const serious = async () => (await new AxeBuilder({ page }).analyze()).violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  await db.dailyContent.deleteMany({ where: { date: pastDate } });
  try {
    await db.dailyContent.createMany({ data: [
      { date: pastDate, kind: "VERSE", publishedTitle: "Salmos 23:1", publishedBody: "O Senhor é o meu pastor.", publishedAt: new Date() },
      { date: pastDate, kind: "DEVOTIONAL", publishedTitle: "Reflexão antiga", publishedBody: "Uma reflexão.", publishedAt: new Date() },
    ] });
    await loginApi(context, "member");
    const before = await completions();
    await page.goto("/");
    await page.getByRole("link", { name: "Devocionais anteriores" }).click();
    await expect(page).toHaveURL(/\/devocional\/anteriores$/);
    expect(await serious()).toEqual([]);
    await page.getByRole("link", { name: /Reflexão antiga/ }).click();
    await expect(page.locator(".daily-header")).toContainText("2 de abril");
    await expect(page.getByText("Devocional de hoje")).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Criar imagem para compartilhar" })).toHaveCount(0);
    expect(await serious()).toEqual([]);
    await page.getByRole("button", { name: /Próxima etapa/ }).click();
    await expect(page.getByRole("button", { name: "Concluir" })).toHaveCount(0);
    await page.getByRole("button", { name: "Fechar", exact: true }).click();
    await expect(page).toHaveURL(/\/devocional\/anteriores$/);
    await page.getByRole("link", { name: /Reflexão antiga/ }).click();
    await page.getByRole("link", { name: "Fechar e voltar aos devocionais anteriores" }).click();
    await expect(page).toHaveURL(/\/devocional\/anteriores$/);
    expect(await completions()).toBe(before);

    await page.goto("/devocional/hoje?data=2019-04-03");
    await expect(page.getByText("Não há devocional publicado neste dia.")).toBeVisible();
    // Data futura ou inválida abre o dia de hoje, nunca o conteúdo daquela data.
    for (const data of ["2999-01-01", "abc", today]) {
      await page.goto(`/devocional/hoje?data=${data}`);
      await expect(page.getByText("Devocional de hoje").first()).toBeVisible();
    }
  } finally {
    await db.dailyContent.deleteMany({ where: { date: pastDate } });
  }
});
