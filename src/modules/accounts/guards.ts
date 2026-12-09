import "server-only";
import { notFound, redirect } from "next/navigation";
import { forbidden, unauthorized } from "@/lib/http";
import { requestSurface } from "@/lib/request-surface";
import { can, type Capability } from "./permissions";
import { getSessionUser, type SessionUser } from "./session";

/** Para Route Handlers: exige sessão válida (401). */
export async function requireApiUser(): Promise<SessionUser> {
  if ((await requestSurface()) !== "APP") throw unauthorized();
  const user = await getSessionUser();
  if (!user) throw unauthorized();
  return user;
}

/** Para Route Handlers: exige sessão e capacidade (401/403). */
export async function requireApiCapability(capability: Capability): Promise<SessionUser> {
  const user = await requireAdminApiUser();
  if (!can(user.roles, capability)) throw forbidden();
  return user;
}

/** Admin surface: exige cookie e registro de sessão com surface=ADMIN. */
export async function requireAdminApiUser(): Promise<SessionUser> {
  if ((await requestSurface()) !== "ADMIN") throw unauthorized();
  const user = await getSessionUser("ADMIN");
  if (!user) throw unauthorized();
  if (!can(user.roles, "admin:access")) throw forbidden();
  return user;
}

/** Admin API: usa sessão ADMIN e capacidade específica no servidor. */
export async function requireAdminApiCapability(capability: Capability): Promise<SessionUser> {
  const user = await requireAdminApiUser();
  if (!can(user.roles, capability)) throw forbidden();
  return user;
}

/** Para páginas: redireciona anônimos para a entrada, preservando o destino. */
export async function requirePageUser(next?: string): Promise<SessionUser> {
  if ((await requestSurface()) !== "APP") notFound();
  const user = await getSessionUser();
  if (!user) redirect(next ? `/entrar?next=${encodeURIComponent(next)}` : "/entrar");
  return user;
}

/** Para páginas administrativas: sem permissão volta ao perfil. */
export async function requirePageCapability(capability: Capability): Promise<SessionUser> {
  const user = await requireAdminPageUser();
  if (!can(user.roles, capability)) redirect("/");
  return user;
}

/** Páginas do portal: anônimo vai ao login do portal; sessão de membro não autentica aqui. */
export async function requireAdminPageUser(next?: string): Promise<SessionUser> {
  if ((await requestSurface()) !== "ADMIN") notFound();
  const user = await getSessionUser("ADMIN");
  if (!user) redirect(next ? `/entrar?next=${encodeURIComponent(next)}` : "/entrar");
  if (!can(user.roles, "admin:access")) redirect("/entrar?erro=sem-acesso");
  return user;
}

/** Admin page: superfície ADMIN mais capacidade específica. */
export async function requireAdminPageCapability(capability: Capability): Promise<SessionUser> {
  const user = await requireAdminPageUser();
  if (!can(user.roles, capability)) redirect("/");
  return user;
}
