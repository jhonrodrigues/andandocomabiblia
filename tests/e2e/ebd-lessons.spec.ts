import { expect, test, type BrowserContext } from "@playwright/test";
import { createHash, randomBytes } from "node:crypto";
import { adminBaseURL, db, loginAdminUi, memberSession } from "./helpers";

// Fluxo completo da aula: admin agenda, professor prepara e envia, equipe aprova, membro estuda.
const TAG = `e2e-aula-${Date.now()}`;
const PDF = Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n");

function farSunday() {
  const d = new Date(Date.UTC(2900 + (Date.now() % 90), 0, 1));
  d.setUTCDate(d.getUTCDate() + ((7 - d.getUTCDay()) % 7));
  return d.toISOString().slice(0, 10);
}

async function portalSession(ctx: BrowserContext, userId: string) {
  const token = randomBytes(32).toString("base64url");
  await db.session.create({ data: { userId, tokenHash: createHash("sha256").update(token).digest("hex"), surface: "ADMIN", expiresAt: new Date(Date.now() + 3600_000) } });
  await ctx.addCookies([{ name: "acb_admin_session", value: token, url: adminBaseURL, httpOnly: true, sameSite: "Lax" }]);
}

const date = farSunday();
let teacherId = "", teamId = "", memberId = "";

test.beforeAll(async () => {
  const mk = (s: string, roles: ("MEMBER" | "TEACHER" | "EBD_TEAM")[]) =>
    db.user.create({ data: { email: `${TAG}-${s}@test.local`, name: `${TAG} ${s}`, passwordHash: "x", roles } });
  teacherId = (await mk("prof", ["MEMBER", "TEACHER"])).id;
  teamId = (await mk("equipe", ["MEMBER", "EBD_TEAM"])).id;
  memberId = (await mk("aluno", ["MEMBER"])).id;
  await db.ebdAssignment.create({ data: { userId: teamId, slot: "MORNING" } });
});

test.afterAll(async () => {
  await db.ebdMeeting.deleteMany({ where: { date: new Date(`${date}T00:00:00Z`) } });
  await db.user.deleteMany({ where: { email: { startsWith: TAG } } });
});

test("aula: agenda, prepara, aprova e o membro estuda @mobile", async ({ browser, page }) => {
  await loginAdminUi(page, "admin");
  await page.goto(`${adminBaseURL}/aulas`);
  await page.getByLabel("Tema da aula").fill(`${TAG} Romanos 8`);
  await page.getByLabel("Domingo").fill(date);
  await page.getByLabel("Professor").selectOption({ label: `${TAG} prof` });
  await page.getByRole("button", { name: "Agendar aula" }).click();
  await page.waitForURL(/\/aulas\/[0-9a-f-]{36}$/);
  const lessonId = page.url().split("/").pop()!;

  const prof = await browser.newContext();
  await portalSession(prof, teacherId);
  const p = await prof.newPage();
  await p.goto(`${adminBaseURL}/aulas`);
  await expect(p.getByRole("heading", { name: "Minhas aulas" })).toBeVisible();
  await p.goto(`${adminBaseURL}/aulas/${lessonId}`);
  await p.getByLabel("Texto-base").fill("Romanos 8.1-17");
  await p.getByLabel("Perguntas para discussão (uma por linha, até 10)").fill("O que é viver no Espírito?");
  await p.getByLabel("Versículos-chave (um por linha, até 10, ex.: Romanos 8.28)").fill("Romanos 8.28");
  await p.getByLabel("Desafio prático da semana").fill("Orar por um colega da turma.");
  await p.getByRole("button", { name: "Salvar" }).click();
  await expect(p.getByText("Aula salva.")).toBeVisible();
  await p.locator('input[type=file]').setInputFiles({ name: "esboco.pdf", mimeType: "application/pdf", buffer: PDF });
  await p.getByRole("button", { name: "Enviar arquivo" }).click();
  await expect(p.getByText("esboco.pdf").first()).toBeVisible();
  await p.getByRole("button", { name: "Enviar para revisão" }).click();
  await expect(p.getByRole("button", { name: "Retirar da revisão" })).toBeVisible();

  const member = await browser.newContext();
  await memberSession(member, memberId);
  const m = await member.newPage();
  expect((await m.goto(`/ebd/aula/${lessonId}`))!.status()).toBe(404);

  const team = await browser.newContext();
  await portalSession(team, teamId);
  const t = await team.newPage();
  await t.goto(`${adminBaseURL}/aulas`);
  await t.getByRole("region", { name: "Aguardando aprovação" }).getByRole("link", { name: new RegExp(`Abrir aula ${TAG} Romanos 8`) }).click();
  await expect(t.getByRole("region", { name: "Prévia para o aluno" }).getByText("Orar por um colega da turma.")).toBeVisible();
  await t.getByRole("button", { name: "Aprovar e publicar" }).click();
  await expect(t.getByText("Aula aprovada e publicada.")).toBeVisible();

  await m.goto(`/ebd/aula/${lessonId}`);
  await expect(m.getByRole("heading", { name: `${TAG} Romanos 8` })).toBeVisible();
  await expect(m.getByText("O que é viver no Espírito?")).toBeVisible();
  await expect(m.getByRole("link", { name: "Ler na Bíblia" })).toHaveAttribute("href", "/biblia/ler/Rom/8?modo=livre#versiculo-1");
  await expect(m.getByRole("link", { name: "Romanos 8.28" })).toHaveAttribute("href", "/biblia/ler/Rom/8?modo=livre#versiculo-28");
  await m.getByRole("button", { name: "Cumpri o desafio" }).click();
  await expect(m.getByRole("button", { name: "Desafio cumprido ✓" })).toHaveAttribute("aria-pressed", "true");
  const href = await m.getByRole("link", { name: /esboco/ }).getAttribute("href");
  const file = await member.request.get(href!);
  expect(file.status()).toBe(200);
  expect(file.headers()["content-type"]).toBe("application/pdf");
  await m.getByRole("textbox", { name: "Minhas anotações" }).fill("Andar no Espírito é diário.");
  await m.getByRole("button", { name: "Salvar anotação" }).click();
  await expect(m.getByText("Anotação salva.")).toBeVisible();
  await m.reload();
  await expect(m.getByRole("textbox", { name: "Minhas anotações" })).toHaveValue("Andar no Espírito é diário.");
  await m.goto("/ebd/caderno");
  await expect(m.getByText("Andar no Espírito é diário.")).toBeVisible();
  await m.goto("/ebd/aulas");
  await expect(m.getByRole("link", { name: new RegExp(`${TAG} Romanos 8`) })).toBeVisible();

  await Promise.all([prof.close(), team.close(), member.close()]);
});
