import { expect, test } from "@playwright/test";
import { creds, db, loginAdminUi, loginApi } from "./helpers";
import { hashPassword } from "../../src/modules/accounts/password";

const APP = "http://localhost:3010";
const ADMIN = "http://admin.localhost:3010";
const ORIGIN_APP = { origin: APP };
const ORIGIN_ADMIN = { origin: ADMIN };

test.describe.configure({ mode: "serial" });

test("admin host exige login; app-host legado /admin redireciona para o portal", async ({ browser }) => {
  const appCtx = await browser.newContext({ baseURL: APP });
  const app = await appCtx.newPage();
  await app.goto("/admin/planos?plano=abc");
  await expect(app).toHaveURL(`${ADMIN}/entrar?next=%2Fplanos%3Fplano%3Dabc`);
  await expect(app.getByRole("heading", { name: "Entrar" })).toBeVisible();

  const adminCtx = await browser.newContext({ baseURL: ADMIN });
  const admin = await adminCtx.newPage();
  await admin.goto("/");
  await expect(admin).toHaveURL(/\/entrar\?next=/);
  await expect(admin.getByRole("heading", { name: "Entrar" })).toBeVisible();
  await expect(admin.getByRole("link", { name: "Criar perfil" })).toHaveCount(0);

  // Host não configurado não cai no shell público nem expõe área admin.
  const unknown = await browser.newPage();
  const response = await unknown.goto("http://untrusted.localhost:3010/admin/planos");
  expect([404, 421]).toContain(response?.status());
  await appCtx.close();
  await adminCtx.close();
  await unknown.close();
});

test("sessões de membro e administração ficam isoladas", async ({ browser }) => {
  const ctx = await browser.newContext();
  await loginApi(ctx, "admin");
  const appCookie = (await ctx.cookies(APP)).find((c) => c.name === "acb_session");
  expect(appCookie).toBeDefined();
  expect((await ctx.cookies(ADMIN)).find((c) => c.name === "acb_admin_session")).toBeUndefined();

  // App cookie não autentica APIs administrativas, mesmo chamando o admin host.
  expect((await ctx.request.get(`${ADMIN}/api/admin/plans`)).status()).toBe(401);
  expect((await ctx.request.get(`${APP}/api/admin/plans`)).status()).toBe(404);
  expect((await ctx.request.get(`${APP}/api/admin/plans`, { headers: { "x-forwarded-host": "admin.localhost:3010" } })).status()).toBe(404);
  // O portal não expõe APIs ou páginas exclusivas do membro.
  expect((await ctx.request.get(`${ADMIN}/api/me`)).status()).toBe(404);

  const adminLogin = await ctx.request.post(`${ADMIN}/api/admin/auth/login`, { data: creds.admin, headers: ORIGIN_ADMIN });
  expect(adminLogin.status()).toBe(200);
  const cookies = await ctx.cookies([APP, ADMIN]);
  const appCookie2 = cookies.find((c) => c.name === "acb_session");
  const adminCookie = cookies.find((c) => c.name === "acb_admin_session");
  expect(appCookie2?.value).toBe(appCookie!.value);
  expect(adminCookie).toBeDefined();
  expect(adminCookie?.domain).not.toContain(".exemplo");
  expect(adminCookie?.httpOnly).toBe(true);
  expect(cookies.filter((c) => c.name === "acb_session" || c.name === "acb_admin_session")).toHaveLength(2);

  expect((await ctx.request.get(`${ADMIN}/api/admin/plans`)).status()).toBe(200);
  expect((await ctx.request.get(`${APP}/api/me`)).status()).toBe(200);
  expect((await ctx.request.get(`${APP}/api/admin/plans`)).status()).toBe(404);

  // Portal anon/member API bloqueada, mas saída do portal preserva sessão do app.
  const logout = await ctx.request.post(`${ADMIN}/api/admin/auth/logout`, { headers: ORIGIN_ADMIN });
  expect(logout.status()).toBe(200);
  expect((await ctx.request.get(`${ADMIN}/api/admin/plans`)).status()).toBe(401);
  expect((await ctx.request.get(`${APP}/api/me`)).status()).toBe(200);
  await ctx.close();
});

test("cadastro local não cria sessão administrativa", async ({ browser }) => {
  const ctx = await browser.newContext();
  const email = `portal-member-${Date.now()}@test.local`;
  const memberSignup = await ctx.request.post(`${APP}/api/auth/register`, {
    data: { name: "Membro Portal", email, password: "senha-forte-portal-123" },
    headers: { ...ORIGIN_APP, "x-forwarded-for": `portal-test-${Date.now()}` },
  });
  expect(memberSignup.status()).toBe(410);
  expect((await ctx.cookies(ADMIN)).find((c) => c.name === "acb_admin_session")).toBeUndefined();
  expect((await ctx.request.get(`${ADMIN}/api/admin/plans`)).status()).toBe(401);
  await ctx.close();
});

test("portal tem menu próprio, links diretos e seção ativa; membro não vê menu admin @mobile", async ({ browser }, info) => {
  const ctx = await browser.newContext({ ...info.project.use, baseURL: APP });
  const page = await ctx.newPage();
  await loginAdminUi(page, "admin");
  await expect(page.getByRole("heading", { name: "Painel administrativo" })).toBeVisible();
  await expect(page.locator(".bottom")).toHaveCount(0);
  if (info.project.name === "mobile") {
    await page.getByLabel("Abrir navegação do portal").click();
    await expect(page.locator(".portal-mobile-drawer").getByRole("link", { name: "Planos" })).toBeVisible();
  } else {
    await expect(page.locator(".portal-rail").getByRole("link", { name: "Visão geral", exact: true })).toHaveAttribute("aria-current", "page");
  }
  await page.goto(`${ADMIN}/ebd/relatorio`);
  const nav = info.project.name === "mobile" ? page.locator(".portal-mobile-drawer") : page.locator(".portal-rail");
  if (info.project.name === "mobile") await page.getByLabel("Abrir navegação do portal").click();
  await expect(nav.getByRole("link", { name: "EBD", exact: true })).toHaveAttribute("aria-current", "page");
  await loginApi(ctx, "admin");
  await page.goto(`${APP}/perfil`);
  await expect(page.getByRole("link", { name: /Painel administrativo/ })).toHaveCount(0);
  await ctx.close();
});

test("perfis de conteúdo, coordenação e equipe EBD mantêm capacidades no portal", async ({ browser }) => {
  const suffix = Date.now();
  const password = "senha-forte-portal-123";
  const hash = await hashPassword(password);
  const ctx = await browser.newContext();
  const scenarios = [
    { role: "CONTENT" as const, allowed: "/api/admin/plans", forbidden: "/api/admin/members", visible: "Planos", hidden: "Membros" },
    { role: "COORDINATOR" as const, allowed: "/api/admin/members", forbidden: "/api/admin/plans", visible: "Membros", hidden: "Planos" },
    { role: "EBD_TEAM" as const, allowed: "/api/admin/ebd/report", forbidden: "/api/admin/plans", visible: "EBD", hidden: "Planos" },
  ];
  try {
    for (const s of scenarios) {
      const email = `portal-${s.role.toLowerCase()}-${suffix}@test.local`;
      await db.user.create({ data: { email, name: s.role, passwordHash: hash, roles: ["MEMBER", s.role] } });
      const login = await ctx.request.post(`${ADMIN}/api/admin/auth/login`, { data: { email, password }, headers: ORIGIN_ADMIN });
      expect(login.status(), s.role).toBe(200);
      expect((await ctx.request.get(`${ADMIN}${s.allowed}`)).status(), s.role).toBe(200);
      expect((await ctx.request.get(`${ADMIN}${s.forbidden}`)).status(), s.role).toBe(403);
      const page = await ctx.newPage();
      await page.goto(ADMIN);
      await expect(page.getByRole("heading", { name: "Capítulos lidos" })).toHaveCount(s.role === "COORDINATOR" ? 1 : 0);
      await expect(page.getByRole("heading", { name: "Presenças na EBD" })).toHaveCount(s.role === "CONTENT" ? 0 : 1);
      await expect(page.locator(".portal-rail").getByRole("link", { name: s.visible, exact: true })).toBeVisible();
      await expect(page.locator(".portal-rail").getByRole("link", { name: s.hidden, exact: true })).toHaveCount(0);
      await ctx.request.post(`${ADMIN}/api/admin/auth/logout`, { headers: ORIGIN_ADMIN });
      await page.close();
    }
  } finally {
    await db.user.deleteMany({ where: { email: { endsWith: `-${suffix}@test.local` } } });
    await ctx.close();
  }
});

test("dashboard alterna período e abre dados diários @mobile", async ({ page }, info) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await loginAdminUi(page, "admin");
  const reading = page.getByRole("region", { name: "Capítulos lidos" });
  await expect(reading).toBeVisible();
  await expect(page.getByRole("region", { name: "Presenças na EBD" })).toBeVisible();
  await expect(page.getByRole("link", { name: "7 dias" })).toHaveAttribute("aria-current", "true");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(info.project.use.viewport!.width);
  if (process.env.ADMIN_QA_SCREENSHOTS) {
    await page.screenshot({ path: `${process.env.ADMIN_QA_SCREENSHOTS}/dashboard-${info.project.name}.png`, fullPage: true });
  }
  await page.getByRole("link", { name: "30 dias" }).click();
  await expect(page).toHaveURL(/\?dias=30$/);
  await expect(page.getByRole("link", { name: "30 dias" })).toHaveAttribute("aria-current", "true");
  await reading.getByText("Ver dados por dia").click();
  await expect(reading.getByRole("row")).toHaveCount(31);
  await page.goto(`${ADMIN}/membros`);
  await expect(page.locator(".admin-head h1")).toBeVisible();
  if (process.env.ADMIN_QA_SCREENSHOTS) {
    await page.screenshot({ path: `${process.env.ADMIN_QA_SCREENSHOTS}/membros-${info.project.name}.png`, fullPage: true });
  }
  expect(errors).toEqual([]);
});
