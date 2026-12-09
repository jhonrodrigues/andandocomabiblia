import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { adminBaseURL, creds, db, loginAdminApi, loginAdminUi, loginApi, resetMember } from "./helpers";
import { hashPassword } from "../../src/modules/accounts/password";

const D = "2100-06-06";

test.describe.configure({ mode: "serial" });

test.afterAll(async () => {
  await db.ebdMeeting.deleteMany({ where: { date: new Date(`${D}T00:00:00Z`) } });
  await db.dailyContent.deleteMany({ where: { date: new Date("2027-01-03T00:00:00Z") } });
  await db.$disconnect();
});

test("EBD: admin gera QR, membro entra pelo link, confirma; repetir, renovar e expirar", async ({ browser }) => {
  await resetMember();
  await db.ebdMeeting.deleteMany({ where: { date: new Date(`${D}T00:00:00Z`) } });

  const adminCtx = await browser.newContext({ baseURL: adminBaseURL });
  const admin = await adminCtx.newPage();
  await loginAdminUi(admin, "admin");
  await admin.goto("/admin/ebd");
  await admin.getByLabel("Data da aula").fill(D);
  await admin.getByLabel("Título da aula").fill("Estudo e2e");
  await admin.getByRole("button", { name: "Gerar QR Code" }).click();
  await admin.waitForURL(/\/ebd\/[0-9a-f-]{36}$/);
  const qrPage = admin.url();
  await expect(admin.locator(".qr-art svg")).toBeVisible();
  await expect(admin.locator("#qr-time")).toContainText("Expira em");
  const link = (await admin.locator(".qr-card p", { hasText: "/ebd/presenca/" }).textContent())!.trim();
  expect(link).toMatch(/\/ebd\/presenca\/[A-Za-z0-9_-]{20,}$/);
  expect(new URL(link).origin).toBe("http://localhost:3010"); // QR sempre abre o app, não o portal
  const path = new URL(link).pathname;

  // Membro anônimo abre o link: vai para a entrada e volta ao mesmo link depois do login.
  const memberCtx = await browser.newContext();
  const member = await memberCtx.newPage();
  await member.goto(path);
  await expect(member).toHaveURL(/\/entrar\?next=%2Febd%2Fpresenca%2F/);
  await member.getByLabel("E-mail").fill(creds.member.email);
  await member.getByLabel("Senha").fill(creds.member.password);
  await member.getByRole("button", { name: "Entrar" }).click();
  await expect(member).toHaveURL(new RegExp(`${path}$`));
  await expect(member.getByText("Estudo e2e")).toBeVisible();
  await member.getByRole("button", { name: "Confirmar presença" }).click();
  await expect(member).toHaveURL(/\/ebd\/confirmado$/);
  await expect(member.getByRole("heading", { name: "Estudo e2e" })).toBeVisible();

  // Repetir o link mostra que já está registrada, sem segunda presença.
  await member.goto(path);
  await expect(member.getByText(/já está registrada/)).toBeVisible();
  expect(await db.ebdAttendance.count({ where: { meeting: { date: new Date(`${D}T00:00:00Z`) } } })).toBe(1);

  // Histórico e jornada do membro.
  await member.goto("/ebd/historico");
  await expect(member.getByText("Estudo e2e")).toBeVisible();
  await member.goto("/jornada");
  await expect(member.locator(".stat", { hasText: "Check-ins da EBD" }).locator("strong")).toHaveText("1");

  // Admin vê a presença no QR e no relatório.
  await admin.reload();
  await expect(admin.locator("#qr-count")).toContainText("1 presença registrada");
  await admin.goto(`/admin/ebd/relatorio?from=${D}&to=${D}`);
  await expect(admin.getByText("Estudo e2e").first()).toBeVisible();

  // Renovar revoga o QR antigo: um segundo membro não confirma com o link antigo.
  await admin.goto(qrPage);
  await admin.getByRole("button", { name: "Renovar QR" }).click();
  await admin.waitForURL((u) => /\/ebd\/[0-9a-f-]{36}$/.test(u.pathname) && u.toString() !== qrPage);
  await expect(admin.locator("#qr-count")).toBeVisible();
  const m2Ctx = await browser.newContext();
  await loginApi(m2Ctx, "member2");
  const old = await m2Ctx.request.post("/api/ebd/checkin", { data: { token: path.split("/").pop() }, headers: { origin: "http://localhost:3010" } });
  expect(old.status()).toBe(410);
  expect((await old.json()).error.code).toBe("qr_closed");

  // Encerrar bloqueia também o QR novo.
  await admin.getByRole("button", { name: "Encerrar QR" }).click();
  await expect(admin.locator("#qr-closed")).toBeVisible();

  // Membro comum não opera o painel da EBD.
  expect((await m2Ctx.request.post("/api/admin/ebd/sessions", { data: { date: D, title: "x", slot: "MORNING" }, headers: { origin: "http://localhost:3010" } })).status()).toBe(404);
  await db.ebdAttendance.deleteMany({ where: { meeting: { date: new Date(`${D}T00:00:00Z`) } } });
  await adminCtx.close();
  await memberCtx.close();
  await m2Ctx.close();
});

test("conteúdo diário: admin publica devocional, vídeo e versículo; membro vê e baixa a arte", async ({ browser }) => {
  await db.dailyContent.deleteMany({ where: { date: new Date("2027-01-03T00:00:00Z") } });
  const adminCtx = await browser.newContext({ baseURL: adminBaseURL });
  const admin = await adminCtx.newPage();
  await loginAdminUi(admin, "admin");
  await admin.goto("/admin/conteudo?data=2027-01-03");

  const dev = admin.locator("#daily-devotional");
  await dev.getByLabel("Título").fill("Caminhar com Deus");
  await dev.getByLabel("Reflexão do dia").fill("Primeiro parágrafo.\n\nSegundo parágrafo.");
  await dev.getByRole("button", { name: "Salvar rascunho" }).click();
  await expect(admin.getByText("Rascunho salvo.")).toBeVisible();
  await expect(admin.getByRole("region", { name: "Devocional", exact: true }).locator(".badge")).toHaveText("Rascunho");
  await dev.getByRole("button", { name: "Prévia" }).click();
  await expect(admin.getByRole("region", { name: /Prévia de Devocional/ })).toContainText("Caminhar com Deus");

  // Membro ainda não vê o rascunho.
  const memberCtx = await browser.newContext();
  await loginApi(memberCtx, "member");
  const member = await memberCtx.newPage();
  await member.goto("/devocional");
  await expect(member.getByText("ainda não foi publicado")).toBeVisible();

  await admin.locator("#daily-devotional").getByRole("button", { name: "Publicar" }).click();
  await expect(admin.getByText("Conteúdo publicado.")).toBeVisible();

  const video = admin.locator("#daily-video");
  await video.getByLabel("Título").fill("Vídeo de teste");
  await video.getByLabel("Link do YouTube").fill("https://evil.example/x");
  await video.getByRole("button", { name: "Publicar" }).click();
  await expect(admin.getByRole("alert").filter({ hasText: "link válido do YouTube" })).toBeVisible();
  await video.getByLabel("Link do YouTube").fill("https://www.youtube.com/watch?v=M7lc1UVf-VE");
  await video.getByRole("button", { name: "Publicar" }).click();
  await expect(admin.getByText("Conteúdo publicado.")).toBeVisible();

  const verse = admin.locator("#daily-verse");
  await verse.getByLabel("Referência bíblica").fill("Salmos 119:105");
  await verse.getByLabel("Texto do versículo").fill("Lâmpada para os meus pés é tua palavra, e luz para o meu caminho.");
  await verse.getByLabel("Edição do texto").selectOption("ARA");
  await verse.getByRole("button", { name: "Publicar" }).click();
  await expect(admin.getByText("Conteúdo publicado.")).toBeVisible();

  await member.goto("/devocional");
  await expect(member.getByRole("heading", { name: "Caminhar com Deus" })).toBeVisible();
  await expect(member.getByText("Segundo parágrafo.")).toBeVisible();
  await member.goto("/video");
  await expect(member.getByRole("heading", { name: "Vídeo de teste" })).toBeVisible();
  await expect(member.getByRole("link", { name: "Fechar vídeo e voltar ao início" })).toBeVisible();
  await expect(member.locator(".video-immersive")).toBeVisible();
  await expect(member.locator("#bottom-nav")).toBeHidden();
  if (process.env.VIDEO_SCREENSHOTS === "1") {
    for (const [name, viewport] of [["mobile", { width: 390, height: 844 }], ["desktop", { width: 1440, height: 900 }]] as const) {
      await member.setViewportSize(viewport);
      await member.screenshot({ path: `/tmp/jb-browser-qa/video-${name}.png` });
    }
  }
  await member.getByRole("button", { name: /Reproduzir Vídeo de teste/ }).click();
  await expect(member.locator("iframe[src*='youtube-nocookie.com/embed/M7lc1UVf-VE']")).toBeVisible();
  await expect(member.locator(".video-poster")).toHaveCount(0); // sem cobrir os controles do player
  await expect(member.locator("iframe[title='Vídeo de teste']")).toHaveAttribute("src", /playsinline=1/);
  await expect(member.getByRole("link", { name: /Abrir direto no YouTube/ })).toHaveAttribute("href", /watch\?v=M7lc1UVf-VE/);
  await member.goto("/");
  await expect(member.locator(".verse-mini")).toContainText("Salmos 119:105 (ARA)");
  await member.goto("/versiculo");
  const [download] = await Promise.all([member.waitForEvent("download"), member.getByRole("button", { name: "Baixar PNG" }).click()]);
  expect(download.suggestedFilename()).toBe("versiculo-do-dia.png");
  await member.getByRole("button", { name: /Stories/ }).click();
  await expect(member.locator(".verse-art.story")).toBeVisible();

  // Comunidade.
  await admin.goto("/admin/comunidade");
  await admin.getByLabel("Link de convite").fill("https://wa.me/123");
  await admin.getByRole("button", { name: "Salvar link" }).click();
  await expect(admin.getByRole("alert").filter({ hasText: "chat.whatsapp.com" })).toBeVisible();
  await admin.getByLabel("Link de convite").fill("https://chat.whatsapp.com/AbCdEf123456");
  await admin.getByRole("button", { name: "Salvar link" }).click();
  await expect(admin.getByText("Comunidade atualizada.")).toBeVisible();
  await member.goto("/comunidade");
  await expect(member.getByRole("link", { name: /Entrar na comunidade/ })).toHaveAttribute("href", "https://chat.whatsapp.com/AbCdEf123456");
  await db.setting.deleteMany({ where: { key: "community" } });
  await adminCtx.close();
  await memberCtx.close();
});

test("acessos: admin redefine senha e gerencia perfis; conexão da Bíblia", async ({ browser }) => {
  const email = `e2e-acesso-${Date.now()}@test.local`;
  await db.user.create({ data: { email, name: "Pessoa Teste", passwordHash: await hashPassword("senha-original-1"), roles: ["MEMBER"] } });
  const adminCtx = await browser.newContext({ baseURL: adminBaseURL });
  const admin = await adminCtx.newPage();
  await loginAdminUi(admin, "admin");

  await admin.goto("/admin/acessos?q=" + encodeURIComponent(email));
  admin.once("dialog", (d) => d.accept());
  await admin.getByRole("button", { name: "Redefinir senha de Pessoa Teste" }).click();
  const temp = (await admin.locator("#temp-password").textContent())!.trim();
  expect(temp.length).toBeGreaterThanOrEqual(10);

  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.goto("/entrar");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill("senha-original-1");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.locator(".form-error")).toContainText("incorretos");
  await page.getByLabel("Senha").fill(temp);
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.waitForURL("http://localhost:3010/");
  // Troca a própria senha.
  await page.goto("/perfil");
  await page.getByLabel("Senha atual").fill(temp);
  await page.getByLabel("Nova senha").fill("senha-nova-12345");
  await page.getByRole("button", { name: "Salvar nova senha" }).click();
  await expect(page.getByText(/Senha atualizada/)).toBeVisible();

  // Perfis: dá perfil de Coordenação.
  await admin.getByRole("button", { name: "Perfis de Pessoa Teste" }).click();
  await admin.getByLabel("Coordenação").check();
  await admin.getByRole("button", { name: "Salvar perfis" }).click();
  await expect(admin.getByText("Perfis atualizados.")).toBeVisible();
  await page.goto(`${adminBaseURL}/entrar`);
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill("senha-nova-12345");
  await page.getByRole("button", { name: "Entrar no portal" }).click();
  await page.waitForURL(`${adminBaseURL}/`);
  await page.goto(`${adminBaseURL}/membros`);
  await expect(page.getByRole("heading", { name: "Progresso dos membros" })).toBeVisible();
  await page.goto(`${adminBaseURL}/planos`);
  await expect(page).toHaveURL(`${adminBaseURL}/`); // coordenação não gerencia planos

  // Teste de conexão da fonte bíblica (servidor de teste local).
  await admin.goto("/admin");
  await admin.getByRole("button", { name: "Testar conexão" }).click();
  await expect(admin.locator("#bible-check")).toContainText("servidor de teste");

  await db.user.deleteMany({ where: { email } });
  await adminCtx.close();
  await ctx.close();
});

test("lembretes: página mostra o estado real do navegador e salva a preferência", async ({ browser }) => {
  const ctx = await browser.newContext();
  await loginApi(ctx, "member");
  const page = await ctx.newPage();
  await page.goto("/perfil/lembretes");
  await expect(page.getByRole("heading", { name: "Lembrete diário" })).toBeVisible();
  await expect(page.getByText(/chaves de notificação/)).toBeVisible(); // VAPID ainda não configurado localmente
  await page.getByLabel("Horário local (Brasília)").fill("06:45");
  await page.getByRole("button", { name: "Salvar lembrete" }).click();
  await expect(page.getByText("Preferência salva.")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Horário local (Brasília)")).toHaveValue("06:45");
  const cron = await ctx.request.post("/api/cron/push", { headers: { origin: "http://localhost:3010" } });
  expect(cron.status()).toBe(400); // sem segredo, não executa
  await ctx.close();
});

test("acessibilidade: sem violações sérias ou críticas nas telas principais @mobile", async ({ browser }) => {
  const ctx = await browser.newContext();
  await loginApi(ctx, "admin");
  await loginAdminApi(ctx, "admin");
  const page = await ctx.newPage();
  const routes = ["/", "/biblia", "/plano", "/leitura/2027-01-03", "/biblia/ler/Gen/5?dia=2027-01-03", "/biblia/salvos", "/jornada", "/perfil", "/ebd", "/conquistas", "/admin", "/admin/planos", "/admin/membros", "/admin/acessos", "/admin/versoes", "/admin/ebd", "/admin/conteudo", "/perfil/lembretes"];
  const problems: string[] = [];
  for (const r of routes) {
    await page.goto(r.startsWith("/admin") ? `${adminBaseURL}${r}` : r);
    if (r.includes("/ler/")) await page.waitForSelector(".verse");
    await page.waitForTimeout(300);
    const res = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).disableRules(["color-contrast"]).analyze();
    for (const v of res.violations.filter((x) => x.impact === "serious" || x.impact === "critical")) problems.push(`${r}: ${v.id} (${v.nodes.length}) ${v.nodes[0]?.target}`);
  }
  expect(problems).toEqual([]);
  await ctx.close();
});

test("EBD dentro do app: membro já logado escaneia o QR e confirma sem novo login", async ({ browser }) => {
  const QRCode = (await import("qrcode")).default;
  const D2 = "2100-06-13";
  await resetMember();
  await db.ebdMeeting.deleteMany({ where: { date: new Date(`${D2}T00:00:00Z`) } });

  const adminCtx = await browser.newContext({ baseURL: adminBaseURL });
  await loginAdminApi(adminCtx, "admin");
  const created = await (await adminCtx.request.post("/api/admin/ebd/sessions", { data: { date: D2, title: "Estudo no app", slot: "EVENING", ttlMinutes: 15 }, headers: { origin: adminBaseURL } })).json();
  const session = await db.ebdSession.findUniqueOrThrow({ where: { id: created.id } });
  const qr = await QRCode.toDataURL(`http://localhost:3010/ebd/presenca/${session.token}`, { margin: 4, width: 480 });

  const ctx = await browser.newContext();
  // Câmera simulada: um canvas com o QR vira o fluxo de vídeo; o leitor real decodifica os quadros.
  await ctx.addInitScript((src) => {
    navigator.mediaDevices.getUserMedia = async () => {
      const canvas = document.createElement("canvas");
      canvas.width = 480;
      canvas.height = 480;
      const img = new Image();
      img.src = src;
      await img.decode();
      const c = canvas.getContext("2d")!;
      const draw = () => { c.drawImage(img, 0, 0); requestAnimationFrame(draw); };
      draw();
      return canvas.captureStream(15);
    };
  }, qr);
  await loginApi(ctx, "member");
  const page = await ctx.newPage();
  const response = await page.goto("/ebd");
  expect(response?.headers()["permissions-policy"]).toContain("camera=(self)");
  await page.getByRole("link", { name: "Fazer check-in" }).click();
  await expect(page).toHaveURL(/\/ebd\/checkin$/);
  await page.getByRole("button", { name: "Abrir câmera" }).click();
  await expect(page).toHaveURL(/\/ebd\/confirmado$/, { timeout: 20000 });
  await expect(page.getByRole("heading", { name: "Estudo no app" })).toBeVisible();
  expect(await db.ebdAttendance.count({ where: { meeting: { date: new Date(`${D2}T00:00:00Z`) } } })).toBe(1);

  // Código manual (sem câmera) e QR inválido.
  await page.goto("/ebd/checkin");
  await page.getByLabel("Link ou código do QR").fill("https://evil.example/x");
  await page.getByRole("button", { name: "Confirmar presença" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Não reconheci" })).toBeVisible();
  await page.getByLabel("Link ou código do QR").fill(session.token);
  await page.getByRole("button", { name: "Confirmar presença" }).click();
  await expect(page).toHaveURL(/\/ebd\/confirmado$/); // repetida: devolve a mesma presença
  expect(await db.ebdAttendance.count({ where: { meeting: { date: new Date(`${D2}T00:00:00Z`) } } })).toBe(1);

  await db.ebdMeeting.deleteMany({ where: { date: new Date(`${D2}T00:00:00Z`) } });
  await adminCtx.close();
  await ctx.close();
});
