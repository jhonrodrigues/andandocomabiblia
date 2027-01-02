import { expect, test } from "@playwright/test";
import { hashPassword } from "../../src/modules/accounts/password";
import { db, memberSession } from "./helpers";

test("fluxo do plano, exploração livre e retorno ao versículo salvo @mobile", async ({ browser }, info) => {
  const email = `reading-flow-${Date.now()}-${info.project.name}@test.local`;
  const password = "senha-teste-123";
  const user = await db.user.create({ data: { email, name: "Leitor", passwordHash: await hashPassword(password) } });
  const ctx = await browser.newContext({ ...info.project.use, baseURL: "http://localhost:3010" });
  try {
    await memberSession(ctx, user.id);
    const page = await ctx.newPage();
    await page.goto("/");
    await page.getByRole("link", { name: "Ler agora" }).click();
    await expect(page).toHaveURL(/\/biblia\/ler\/Gen\/5\?dia=2027-01-03/);
    await page.locator(".verse").first().waitFor();
    await expect(page.getByText("Plano · 3 de janeiro de 2027")).toBeVisible();
    await page.getByRole("button", { name: "Marcar como lido" }).click();
    await page.getByRole("link", { name: /Ler próximo capítulo do dia/ }).click();
    await expect(page).toHaveURL(/\/Gen\/6/);
    await page.locator(".verse").first().waitFor();
    await page.getByRole("button", { name: "Marcar como lido" }).click();
    await page.getByRole("link", { name: /Ler próximo capítulo do dia/ }).click();
    await expect(page).toHaveURL(/\/Matt\/2/); // ordem do plano, não Mateus/Gênesis seguinte por ordem bíblica
    // Anterior/Próximo seguem o plano mesmo sem marcar como lido.
    await page.locator(".verse").first().waitFor();
    await expect(page.getByRole("link", { name: /^Próximo/ })).toHaveAttribute("href", /\/Gen\/7\?.*dia=2027-01-04/); // fim do dia: segue para o dia seguinte
    await page.getByRole("link", { name: /^Anterior/ }).click();
    await expect(page).toHaveURL(/\/Gen\/6\?.*dia=2027-01-03/);
    await page.getByRole("link", { name: /^Próximo/ }).click();
    await expect(page).toHaveURL(/\/Matt\/2\?.*dia=2027-01-03/);
    await page.locator(".verse").first().waitFor();
    await page.getByRole("button", { name: "Marcar como lido" }).click();
    await expect(page.locator(".day-celebration")).toBeAttached();
    await expect(page.getByRole("link", { name: /Adiantar leitura de amanhã/ })).toHaveAttribute("href", /\/Gen\/7\?.*dia=2027-01-04/);
    await page.getByRole("button", { name: "Desmarcar capítulo" }).click();
    await expect(page.locator(".day-celebration")).toHaveCount(0);
    await page.goto("/leitura/2027-01-03");
    const third = page.getByRole("checkbox", { name: /Mateus 2/ });
    await expect(third).not.toBeChecked();
    await page.getByRole("link", { name: "Abrir Mateus 2" }).click();
    await expect(page).toHaveURL(/\/Matt\/2/);
    await page.goto("/leitura/2027-01-03");
    await expect(page.getByRole("checkbox", { name: /Mateus 2/ })).not.toBeChecked(); // abrir não marca
    // O plano fica em Planos, do menu à seta de voltar.
    const nav = page.getByRole("navigation", { name: "Navegação principal" }).filter({ visible: true });
    const current = nav.locator('[aria-current="page"]');
    await expect(current).toHaveText("Planos");
    await page.getByRole("link", { name: "Abrir Gênesis 5" }).click();
    await page.locator(".verse").first().waitFor();
    await expect(current).toHaveText("Planos");
    await expect(page.getByLabel("Capítulo", { exact: true })).toHaveCount(0);
    await page.getByRole("link", { name: "Voltar", exact: true }).click();
    await expect(page).toHaveURL(/\/leitura\/2027-01-03/);
    await page.getByRole("link", { name: "Voltar" }).click();
    await expect(page).toHaveURL(/\/plano$/);
    // A Bíblia não mostra o plano e segue a sequência dos livros.
    await nav.getByRole("link", { name: "Bíblia" }).click();
    await expect(page.getByText("Comece sua leitura")).toBeVisible(); // ler o plano não muda a retomada da Bíblia
    await expect(page.getByRole("link", { name: /Leitura de hoje|Próxima leitura/ })).toHaveCount(0);
    await expect(page.getByRole("link", { name: /Versículos salvos/ })).toBeVisible();
    await page.getByRole("link", { name: /Explorar a Bíblia/ }).click();
    await page.getByLabel(/^Livro/).selectOption({ label: "Gênesis" });
    await page.getByLabel("Capítulo").selectOption("5");
    await page.getByRole("button", { name: "Abrir capítulo" }).click();
    await expect(page).toHaveURL(/modo=livre/);
    await expect(current).toHaveText("Bíblia");
    await expect(page.getByRole("link", { name: /^Próximo/ })).toHaveAttribute("href", /\/Gen\/6\?.*modo=livre/);
    await expect(page.getByRole("button", { name: "Marcar como lido" })).toHaveCount(0);
    await page.locator(".verse").nth(1).click();
    await page.getByRole("button", { name: "Mais ações" }).click();
    await page.getByRole("region", { name: "Ações para os versículos selecionados" }).getByRole("button", { name: "Salvar nota", exact: true }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Salvar", exact: true }).click();
    await expect(page.getByRole("region", { name: "Ações para os versículos selecionados" })).toHaveCount(0);
    await page.goto("/biblia/salvos");
    await page.getByRole("link", { name: "Abrir versículo" }).click();
    await expect(page).toHaveURL(/#versiculo-2$/);
    await expect(page.locator("#versiculo-2")).toBeInViewport();
    await page.goto("/plano");
    await page.getByRole("button", { name: "Próximo mês" }).click();
    await expect(page.getByRole("heading", { name: "Fevereiro de 2027", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Mês anterior" }).click();
    await expect(page.getByRole("heading", { name: "Janeiro de 2027", exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    if (process.env.READING_FLOW_SCREENSHOTS === "1") {
      await page.screenshot({ path: `/tmp/jb-browser-qa/reading-plan-new-${info.project.name}.png` });
      await page.goto("/biblia");
      await page.screenshot({ path: `/tmp/jb-browser-qa/reading-bible-new-${info.project.name}.png` });
    }
  } finally {
    await ctx.close();
    await db.user.deleteMany({ where: { id: user.id } });
  }
});
