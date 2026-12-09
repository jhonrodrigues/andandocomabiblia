import "server-only";
import { redirect } from "next/navigation";
import { forbidden, unauthorized } from "@/lib/http";
import { can, type Capability } from "./permissions";
import { getSessionUser, type SessionUser } from "./session";

/** Para Route Handlers: exige sessão válida (401). */
export async function requireApiUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) throw unauthorized();
  return user;
}

/** Para Route Handlers: exige sessão e capacidade (401/403). */
export async function requireApiCapability(capability: Capability): Promise<SessionUser> {
  const user = await requireApiUser();
  if (!can(user.roles, capability)) throw forbidden();
  return user;
}

/** Para páginas: redireciona anônimos para a entrada, preservando o destino. */
export async function requirePageUser(next?: string): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect(next ? `/entrar?next=${encodeURIComponent(next)}` : "/entrar");
  return user;
}

/** Para páginas administrativas: sem permissão volta ao perfil. */
export async function requirePageCapability(capability: Capability): Promise<SessionUser> {
  const user = await requirePageUser();
  if (!can(user.roles, capability)) redirect("/perfil");
  return user;
}
