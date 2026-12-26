import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import type { BrowserContext, Page } from "@playwright/test";
import { createHash, randomBytes } from "node:crypto";

export const db = new PrismaClient();
export const adminBaseURL = process.env.ADMIN_URL ?? "http://admin.localhost:3010";

export const creds = {
  admin: { email: process.env.SEED_ADMIN_EMAIL!, password: process.env.SEED_ADMIN_PASSWORD! },
  member: { email: process.env.SEED_MEMBER_EMAIL!, password: process.env.SEED_MEMBER_PASSWORD! },
  member2: { email: process.env.SEED_MEMBER2_EMAIL!, password: process.env.SEED_MEMBER2_PASSWORD! },
  coordinator: { email: process.env.SEED_COORDINATOR_EMAIL!, password: process.env.SEED_COORDINATOR_PASSWORD! },
};
export async function loginUi(page: Page, who: keyof typeof creds) {
  await loginApi(page.context(), who);
  await page.goto("/");
}

export async function loginAdminUi(page: Page, who: keyof typeof creds) {
  await page.goto(`${adminBaseURL}/entrar`);
  await page.getByLabel("E-mail").fill(creds[who].email);
  await page.getByLabel("Senha").fill(creds[who].password);
  await page.getByRole("button", { name: "Entrar no portal" }).click();
  await page.waitForURL(`${adminBaseURL}/`);
}

export async function loginApi(ctx: BrowserContext, who: keyof typeof creds) {
  const user = await db.user.findUniqueOrThrow({ where: { email: creds[who].email.toLowerCase() } });
  await memberSession(ctx, user.id);
}

// Sessão de fixture: fluxos de leitura não dependem da API InPeace externa.
export async function memberSession(ctx: BrowserContext, userId: string) {
  const token = randomBytes(32).toString("base64url");
  await db.session.create({ data: { userId, tokenHash: createHash("sha256").update(token).digest("hex"), surface: "MEMBER", expiresAt: new Date(Date.now() + 3600_000) } });
  // O convite de instalação é um modal no Início; os fluxos não devem esbarrar nele.
  await ctx.addInitScript(() => { for (const key of ["acb_install_prompt", "acb_native_prompt"]) localStorage.setItem(key, "1"); });
  await ctx.addCookies([{ name: "acb_session", value: token, url: "http://localhost:3010", httpOnly: true, sameSite: "Lax" }]);
}

export async function loginAdminApi(ctx: BrowserContext, who: keyof typeof creds) {
  const res = await ctx.request.post(`${adminBaseURL}/api/admin/auth/login`, {
    data: creds[who],
    headers: { origin: adminBaseURL },
  });
  if (!res.ok()) throw new Error(`portal login ${who}: ${res.status()}`);
}

/** Zera os dados pessoais da conta de membro de desenvolvimento para o teste ser repetível. */
export async function resetMember() {
  const user = await db.user.findUniqueOrThrow({ where: { email: creds.member.email.toLowerCase() } });
  await db.readingProgress.deleteMany({ where: { userId: user.id } });
  await db.verseHighlight.deleteMany({ where: { userId: user.id } });
  await db.savedVerse.deleteMany({ where: { userId: user.id } });
  await db.readingPosition.deleteMany({ where: { userId: user.id } });
  await db.readerPreference.deleteMany({ where: { userId: user.id } });
  return user;
}
