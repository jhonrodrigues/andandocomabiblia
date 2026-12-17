import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import type { Role, SessionSurface } from "@prisma/client";
import { db } from "@/lib/db";
import { env, isProduction } from "@/lib/env";
import { can } from "./permissions";

export const SESSION_COOKIE = "acb_session";
export const ADMIN_SESSION_COOKIE = "acb_admin_session";
const TOUCH_INTERVAL_MS = 10 * 60 * 1000;

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  roles: Role[];
}

export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export const sessionCookieName = (surface: SessionSurface = "MEMBER") =>
  surface === "ADMIN" ? ADMIN_SESSION_COOKIE : SESSION_COOKIE;

/** Cria a sessão no banco e devolve o token. O app nativo o envia em Authorization: Bearer. */
export async function createSession(userId: string, userAgent?: string | null, surface: SessionSurface = "MEMBER", adminInpeaceId: string | null = null) {
  const token = randomBytes(32).toString("base64url");
  const ttlMs = env().SESSION_TTL_DAYS * 86_400_000;
  const expiresAt = new Date(Date.now() + ttlMs);
  await db.session.create({
    data: { tokenHash: hashToken(token), userId, surface, expiresAt, adminInpeaceId, userAgent: userAgent?.slice(0, 200) ?? null },
  });
  return { token, expiresAt };
}

/** Cria a sessão no banco e grava o cookie httpOnly. Só em Route Handlers / Server Actions. */
export async function startSession(userId: string, userAgent?: string | null, surface: SessionSurface = "MEMBER", adminInpeaceId: string | null = null): Promise<void> {
  const { token, expiresAt } = await createSession(userId, userAgent, surface, adminInpeaceId);
  (await cookies()).set(sessionCookieName(surface), token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProduction(),
    path: "/",
    expires: expiresAt,
  });
}

/** Token da requisição. Bearer (app nativo) só vale para membro; o portal aceita apenas cookie. */
async function requestToken(surface: SessionSurface): Promise<string | undefined> {
  const bearer = surface === "MEMBER" ? /^Bearer (\S+)$/i.exec((await headers()).get("authorization") ?? "")?.[1] : undefined;
  return bearer ?? (await cookies()).get(sessionCookieName(surface))?.value;
}

export async function endSession(surface: SessionSurface = "MEMBER"): Promise<void> {
  const jar = await cookies();
  const cookie = sessionCookieName(surface);
  const token = await requestToken(surface);
  if (token) await db.session.deleteMany({ where: { tokenHash: hashToken(token), surface } });
  jar.set(cookie, "", { httpOnly: true, sameSite: "lax", secure: isProduction(), path: "/", maxAge: 0 });
}

/** Resolve token no DB e exige superfície correspondente. Exportada para testes de isolamento. */
export async function findSessionUser(token: string, surface: SessionSurface = "MEMBER"): Promise<SessionUser | null> {
  const session = await db.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: true },
  });
  if (!session || session.surface !== surface || session.expiresAt <= new Date() || !session.user.isActive) return null;
  if (surface === "ADMIN" && (!can(session.user.roles, "admin:access") ||
    (process.env.ADMIN_INPEACE_ONLY === "true" && !session.adminInpeaceId) ||
    (session.adminInpeaceId && session.adminInpeaceId !== session.user.adminInpeaceId))) return null;
  if (Date.now() - session.lastUsedAt.getTime() > TOUCH_INTERVAL_MS) {
    void db.session.update({ where: { id: session.id }, data: { lastUsedAt: new Date() } }).catch(() => undefined);
  }
  const { id, email, name, roles } = session.user;
  return { id, email, name, roles };
}

/** Usuário da sessão da superfície atual (ou null); identidade vem do cookie httpOnly ou do Bearer do app. */
export const getSessionUser = cache(async (surface: SessionSurface = "MEMBER"): Promise<SessionUser | null> => {
  const token = await requestToken(surface);
  if (!token) return null;
  return findSessionUser(token, surface);
});

export async function revokeAllSessions(userId: string) {
  await db.session.deleteMany({ where: { userId } });
}

export async function currentTokenHash(surface: SessionSurface = "MEMBER"): Promise<string | undefined> {
  const token = await requestToken(surface);
  return token ? hashToken(token) : undefined;
}
