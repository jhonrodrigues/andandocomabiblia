import { expect, test } from "@playwright/test";
import { adminBaseURL, db, loginAdminApi, loginAdminUi, loginApi, loginUi, resetMember } from "./helpers";

const ORIGIN = { origin: "http://localhost:3010" };

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  await resetMember();
});
test.afterAll(async () => {
  await db.$disconnect();
});

test("fluxo completo: admin publica, membro lê, destaca, salva, conclui e recarrega @mobile", async ({ browser }, info) => {
  const mobile = info.project.name === "mobile";
  await resetMember();

  // 1. Administrador carrega o calendário 2027 do folheto e publica.
  const adminCtx = await browser.newContext(info.project.use);
  const admin = await adminCtx.newPage();
  await loginAdminUi(admin, "admin");
  await admin.goto("/admin/planos");
  admin.once("dialog", (d) => d.accept()); // confirma substituir o rascunho quando já há dias
  await admin.getByRole("button", { name: "Carregar calendário 2027" }).click();
  await expect(admin.getByText(/Calendário 2027 carregado no rascunho \(365 dias\)/)).toBeVisible();
  await admin.getByRole("button", { name: "Publicar plano" }).click();
  await expect(admin.getByText(/Plano publicado/)).toBeVisible();
  // Editor do dia: capítulos como etiquetas e sugestão de continuação (sem salvar).
  await admin.getByLabel("Data da leitura").fill("2027-01-03");
  const picked = admin.getByRole("list", { name: "Capítulos escolhidos, na ordem de leitura" });
  await expect(picked.getByRole("button")).toHaveText(["Gênesis 5 ×", "Gênesis 6 ×", "Mateus 2 ×"]);
  await picked.getByRole("button", { name: "Remover Mateus 2" }).click();
  await expect(admin.getByRole("group", { name: "Continuar a sequência" }).getByRole("button")).toHaveText(["+ Mateus 2"]);

  // 2. Membro vê só os dias publicados e abre Gênesis 5, Gênesis 6 e Mateus 2 em 3 de janeiro.
  const memberCtx = await browser.newContext(info.project.use);
  const member = await memberCtx.newPage();
  await loginUi(member, "member");
  await member.goto("/leitura/2027-01-03");
  const names = await member.locator(".chapter .day-chapter-link b").allTextContents();
  expect(names).toEqual(["Gênesis 5", "Gênesis 6", "Mateus 2"]);
  expect((await member.goto("/leitura/2028-01-20"))?.status()).toBe(404);
  await member.goto("/leitura/2027-01-03");

  // 3. Abre o capítulo no leitor interno e confere edição, referência e ordem dos versículos.
  await member.getByRole("link", { name: "Abrir Gênesis 5" }).click();
  await member.waitForSelector(".verse");
  await expect(member.getByRole("heading", { name: "Gênesis 5", level: 2 })).toBeVisible();
  const verseNums = await member.locator(".verse .vnum").allTextContents();
  expect(verseNums.slice(0, 3)).toEqual(["1", "2", "3"]);
  await expect(member.locator(".reader-title small")).toContainText("NVI");

  // 4. Destaca o versículo 1 (rosa) e salva o 2 com nota.
  await member.locator(".verse").nth(0).click();
  await member.getByRole("button", { name: "Destacar", exact: true }).click();
  await member.getByRole("button", { name: "Destacar em Rosa" }).click();
  await expect(member.locator(".verse").nth(0)).toHaveAttribute("data-color", "rose");
  await expect(member.getByRole("region", { name: "Ações para os versículos selecionados" })).toHaveCount(0);
  await member.locator(".verse").nth(1).click();
  await member.getByRole("button", { name: "Mais ações" }).click();
  await member.getByRole("button", { name: "Salvar nota", exact: true }).click();
  await member.getByLabel("Nota (opcional)").fill("Nota do teste e2e");
  await member.getByRole("dialog").getByRole("button", { name: "Salvar", exact: true }).click();
  await expect(member.locator(".verse-note")).toHaveText("Nota do teste e2e");

  // 5. Marca o capítulo como lido e recarrega.
  await member.getByRole("button", { name: "Marcar como lido" }).click();
  await expect(member.getByRole("button", { name: "Desmarcar capítulo" })).toBeVisible();
  await member.reload();
  await member.waitForSelector(".verse");
  await expect(member.locator(".verse").nth(0)).toHaveAttribute("data-color", "rose");
  await expect(member.locator(".verse-note")).toHaveText("Nota do teste e2e");
  await expect(member.getByRole("button", { name: "Desmarcar capítulo" })).toBeVisible();

  // 6. Troca de edição, de fonte e retomada da Bíblia, que o plano não altera.
  await member.getByLabel(/^Edição/).selectOption("ARA");
  await expect(member).toHaveURL(/ed=ARA/);
  await member.waitForSelector(".verse");
  await expect(member.locator(".reader-title small")).toContainText("ARA");
  await member.getByRole("button", { name: "Aumentar fonte" }).click();
  await expect(member.getByLabel(/^Livro/)).toHaveCount(0); // no plano, quem escolhe é o dia
  await member.goto("/biblia");
  await expect(member.getByText("Comece sua leitura")).toBeVisible();
  await member.getByRole("link", { name: "Começar leitura" }).click();
  await member.waitForSelector(".verse");
  const saved = member.waitForResponse((r) => r.url().includes("/api/reader/position") && r.request().method() === "PUT" && r.url().length > 0, { timeout: 15000 });
  await member.getByLabel(/^Livro/).selectOption({ label: "João" });
  await member.waitForSelector(".verse");
  await saved;
  await member.goto("/biblia");
  await expect(member.getByText(/Você parou em João 1/)).toBeVisible();

  // 7. Dia só conclui com todos os capítulos; desfazer reabre.
  await member.goto("/leitura/2027-01-03");
  await expect(member.getByText("1 de 3 capítulos lidos")).toBeVisible();
  await member.getByRole("checkbox", { name: /Gênesis 6/ }).check();
  await member.getByRole("checkbox", { name: /Mateus 2/ }).check();
  await expect(member.getByText("Leitura concluída. Seu progresso foi atualizado.")).toBeVisible();
  await member.reload();
  await expect(member.getByText("3 de 3 capítulos lidos")).toBeVisible();
  await member.getByRole("checkbox", { name: /Mateus 2/ }).uncheck();
  await expect(member.getByText("2 de 3 capítulos lidos")).toBeVisible();
  await expect(member.getByText("Leitura concluída. Seu progresso foi atualizado.")).toHaveCount(0);
  await member.getByRole("checkbox", { name: /Mateus 2/ }).check();
  await expect(member.getByText("3 de 3 capítulos lidos")).toBeVisible();

  // 8. Salvos agrupados por livro, com a nota.
  await member.goto("/biblia/salvos");
  await expect(member.getByText("Gênesis 5:2 (NVI)")).toBeVisible();
  await expect(member.getByText("Nota do teste e2e")).toBeVisible();

  // 9. Administrador vê o progresso do membro.
  await admin.goto("/admin/membros?q=Alex");
  const row = admin.locator("tr", { hasText: "Alex" });
  await expect(row).toContainText("3"); // capítulos
  await row.getByRole("link", { name: "Alex" }).click();
  await expect(admin.getByText("3 / 3 · concluído").first()).toBeVisible();

  // 10. Sem rolagem horizontal na tela do leitor e na lista do dia.
  await member.goto("/biblia/ler/Gen/5?dia=2027-01-03");
  await member.waitForSelector(".verse");
  const overflow = await member.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  if (mobile) await expect(member.locator("#bottom-nav")).toBeVisible();

  await adminCtx.close();
  await memberCtx.close();
});

test("outro membro e anônimo não acessam os dados do primeiro membro", async ({ browser, playwright, baseURL }) => {
  // Garante dados do membro 1.
  const user = await resetMember();
  await db.verseHighlight.create({ data: { userId: user.id, bookId: 1, chapter: 5, verse: 1, color: "rose" } });
  const saved = await db.savedVerse.create({
    data: { userId: user.id, bookId: 1, chapter: 5, verse: 2, editionCode: "NVI", reference: "Gênesis 5:2 (NVI)", verseText: "privado", note: "segredo" },
  });
  const plan = await db.readingPlan.findFirstOrThrow({ where: { isCurrent: true } });
  await db.readingProgress.create({ data: { userId: user.id, planId: plan.id, date: new Date("2027-01-03T00:00:00Z"), bookId: 1, chapter: 5 } });

  // Anônimo: 401 nas APIs e redirecionamento nas páginas.
  const anon = await playwright.request.newContext({ baseURL });
  for (const url of ["/api/progress", "/api/reader/saved", "/api/reader/highlights?bookId=1&chapter=5", "/api/reader/position", "/api/bible/chapter?edition=NVI&book=1&chapter=5"]) {
    expect((await anon.get(url)).status(), url).toBe(401);
  }
  for (const url of ["/api/admin/members", `/api/admin/members/${user.id}`, "/api/admin/plans"]) {
    expect((await anon.get(url)).status(), url).toBe(404); // admin API não é montada no host do app
  }
  expect((await anon.put("/api/progress", { data: { date: "2027-01-03", bookId: 1, chapter: 5 }, headers: ORIGIN })).status()).toBe(401);
  const page = await (await browser.newContext()).newPage();
  await page.goto("/admin/membros");
  await expect(page).toHaveURL(new RegExp(`${adminBaseURL.replaceAll(".", "\\.")}\/entrar\\?next=`));
  await page.goto("/biblia/salvos");
  await expect(page).toHaveURL(/\/entrar/);
  // Origem estranha é recusada mesmo com sessão.
  const m1 = await browser.newContext();
  await loginApi(m1, "member");
  expect((await m1.request.put("/api/progress", { data: { date: "2027-01-03", bookId: 1, chapter: 6 }, headers: { origin: "https://evil.example" } })).status()).toBe(403);

  // Membro 2 (Ana): enxerga só os próprios dados e não acessa rotas administrativas.
  const m2 = await browser.newContext();
  await loginApi(m2, "member2");
  const savedList = await (await m2.request.get("/api/reader/saved")).json();
  expect(JSON.stringify(savedList)).not.toContain("segredo");
  const hl = await (await m2.request.get("/api/reader/highlights?bookId=1&chapter=5")).json();
  expect(hl.highlights).toEqual([]);
  const prog = await (await m2.request.get("/api/progress")).json();
  expect(prog.days.find((d: { date: string }) => d.date === "2027-01-03")?.done ?? 0).toBe(0); // Ana tem só dias 1-2 (seed)
  expect((await m2.request.patch(`/api/reader/saved/${saved.id}`, { data: { note: "invasão" }, headers: ORIGIN })).status()).toBe(404);
  expect((await m2.request.delete(`/api/reader/saved/${saved.id}`, { headers: ORIGIN })).status()).toBe(404);
  for (const url of ["/api/admin/members", `/api/admin/members/${user.id}`, "/api/admin/plans", "/api/admin/status"]) {
    expect((await m2.request.get(url)).status(), url).toBe(404);
  }
  expect((await m2.request.post(`/api/admin/plans/${plan.id}/publish`, { headers: ORIGIN })).status()).toBe(404);
  expect((await m2.request.put(`/api/admin/plans/${plan.id}/days`, { data: { date: "2027-01-09", lines: ["Gênesis 1"] }, headers: ORIGIN })).status()).toBe(404);
  const memberAdminLogin = await m2.request.post(`${adminBaseURL}/api/admin/auth/login`, { data: { email: "membro2@acb.local", password: process.env.SEED_MEMBER2_PASSWORD }, headers: { origin: adminBaseURL } });
  expect(memberAdminLogin.status()).toBe(403);
  const p2 = await m2.newPage();
  await p2.goto("/admin/membros");
  await expect(p2).toHaveURL(new RegExp(`${adminBaseURL.replaceAll(".", "\\.")}\/entrar\\?next=`));
  // O registro do membro 1 continua intacto.
  expect(await db.savedVerse.findUnique({ where: { id: saved.id } })).toMatchObject({ note: "segredo" });

  // Coordenação consulta progresso, mas não publica plano.
  const co = await browser.newContext({ baseURL: adminBaseURL });
  await loginAdminApi(co, "coordinator");
  expect((await co.request.get("/api/admin/members")).status()).toBe(200);
  expect((await co.request.post(`/api/admin/plans/${plan.id}/publish`, { headers: { origin: adminBaseURL } })).status()).toBe(403);

  // Administrador consulta.
  const ad = await browser.newContext({ baseURL: adminBaseURL });
  await loginAdminApi(ad, "admin");
  const list = await (await ad.request.get("/api/admin/members?q=Alex")).json();
  expect(list.members[0].chapters).toBe(1);
  expect((await ad.request.get("/api/admin/status")).status()).toBe(200);
  const status = JSON.stringify(await (await ad.request.get("/api/admin/status")).json());
  expect(status).not.toContain(process.env.BIBLE_API_TOKEN ?? "__sem_token__");
});

test("sessão de membro não abre o portal e pode sair", async ({ page }) => {
  await loginApi(page.context(), "member");
  await page.goto("/admin");
  await expect(page).toHaveURL(new RegExp(`${adminBaseURL.replaceAll(".", "\\.")}\/entrar\\?next=`));
  await page.goto("/perfil");
  await page.getByRole("button", { name: "Sair da conta" }).click();
  await page.waitForURL(/boas-vindas/);
});

test("erro da fonte bíblica mostra estado de erro com nova tentativa", async ({ browser }) => {
  const ctx = await browser.newContext();
  await loginApi(ctx, "member");
  const page = await ctx.newPage();
  await page.route("**/api/bible/chapter**", (route) =>
    route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: { code: "bible_unavailable", message: "A fonte bíblica está indisponível no momento." } }) }),
  );
  await page.goto("/biblia/ler/Gen/1");
  await expect(page.locator(".reader-state")).toContainText("indisponível");
  await page.unroute("**/api/bible/chapter**");
  await page.getByRole("button", { name: "Tentar novamente" }).click();
  await expect(page.locator(".verse").first()).toBeVisible();
});

test("navegação por teclado chega ao leitor e aos controles @mobile", async ({ browser }) => {
  const ctx = await browser.newContext();
  await loginApi(ctx, "member");
  const page = await ctx.newPage();
  await page.goto("/biblia/ler/Gen/1");
  await page.waitForSelector(".verse");
  await page.locator(".verse").first().focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".verse").first()).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Copiar" })).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(page.locator(":focus")).toBeVisible();
});

test("compara versículos e continua na versão escolhida @mobile", async ({ browser }, info) => {
  const ctx = await browser.newContext(info.project.use);
  await loginApi(ctx, "member");
  const page = await ctx.newPage();
  await page.goto("/biblia/ler/Gen/1?ed=ARA&modo=livre");
  await page.waitForSelector(".verse");
  await page.locator(".verse").nth(0).click();
  await page.locator(".verse").nth(1).click();
  await page.getByRole("button", { name: "Mais ações" }).click();
  await page.getByRole("button", { name: "Comparar versões" }).click();
  const dialog = page.getByRole("dialog", { name: "Comparar versões" });
  await expect(dialog).toContainText("Gênesis 1:1-2");
  const switchButton = dialog.getByRole("button", { name: /Ler em / }).first();
  await expect(switchButton).toBeVisible();
  const code = (await switchButton.textContent())!.replace("Ler em ", "").trim();
  await switchButton.click();
  await expect(page).toHaveURL(/#versiculo-1$/);
  await expect(page.locator(".reader-title small")).toContainText(code);
  await expect.poll(async () => (await (await ctx.request.get("/api/reader/preferences")).json()).editionCode).toBe(code);
  await ctx.close();
});

test("exporta a seleção bíblica em PNG e mantém a seleção @mobile", async ({ page }) => {
  await loginApi(page.context(), "member");
  await page.goto("/biblia/ler/Gen/1?ed=ARA&modo=livre");
  await page.locator(".verse").nth(0).click();
  await page.locator(".verse").nth(1).click();
  const selected = await page.locator('.verse[aria-pressed="true"]').allTextContents();
  await expect(page.getByRole("button", { name: "Compartilhar" })).toBeHidden();
  await expect(page.getByText("Compartilhar, comparar versões e salvar nota")).toBeVisible();
  await page.getByRole("button", { name: "Mais ações" }).click();
  await page.getByRole("button", { name: "Compartilhar" }).click({ timeout: 5000 });
  const dialog = page.getByRole("dialog", { name: "Compartilhar versículos" });
  await expect(dialog.locator("cite")).toHaveText("Gênesis 1:1-2 (ARA)");
  for (const text of selected) await expect(dialog.locator("blockquote")).toContainText(text.replace(/^\d+/, "").trim());
  await dialog.getByRole("button", { name: /Stories/ }).click();
  const download = page.waitForEvent("download");
  await dialog.getByRole("button", { name: "Baixar PNG" }).click();
  expect((await download).suggestedFilename()).toBe("versiculo.png");
  await dialog.getByRole("button", { name: "Fechar" }).click();
  await expect(page.locator('.verse[aria-pressed="true"]')).toHaveCount(2);
});

test("leitor mostra os direitos do texto e registra o uso na API.Bible", async ({ browser }) => {
  const ctx = await browser.newContext();
  await loginApi(ctx, "member");
  const page = await ctx.newPage();
  await page.route("**/api/bible/chapter**", async (route) => {
    const chapter = new URL(route.request().url()).searchParams.get("chapter");
    const response = await route.fetch();
    await route.fulfill({ response, json: { ...(await response.json()), copyright: "© Titular do texto.", fumsToken: `fums-${chapter}` } });
  });
  // Dublê do script real: guarda o que foi registrado, sem sair para a rede.
  await page.route("https://pkg.api.bible/**", (route) => route.fulfill({ contentType: "text/javascript", body: "window.seen=(window.fumsData||[]).slice();window.fums=(...a)=>window.seen.push(a);" }));
  await page.goto("/biblia/ler/Gen/2?modo=livre");
  await expect(page.locator(".reader-copyright")).toContainText("© Titular do texto.");
  await expect(page.locator(".reader-copyright a")).toHaveAttribute("href", "https://api.bible");
  const seen = () => page.evaluate(() => [...new Set(((window as unknown as { seen?: string[][] }).seen ?? []).map((a) => a.join(":")))]);
  await expect.poll(seen).toEqual(["trackView:fums-2"]); // os vizinhos pré-carregados não contam como leitura
  await page.getByRole("link", { name: "Próximo" }).click();
  await expect.poll(seen).toEqual(["trackView:fums-2", "trackView:fums-3"]);
  await ctx.close();
});
