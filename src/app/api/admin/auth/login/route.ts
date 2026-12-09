import { NextRequest } from "next/server";
import { errorResponse, json, readJson, route } from "@/lib/http";
import { hit, reset } from "@/lib/rate-limit";
import { can } from "@/modules/accounts/permissions";
import { authenticate, loginSchema } from "@/modules/accounts/service";
import { startSession } from "@/modules/accounts/session";
import { requestSurface } from "@/lib/request-surface";

export const POST = route(async (req: NextRequest) => {
  if ((await requestSurface()) !== "ADMIN") return errorResponse(404, "not_found", "Não encontrado.");
  const input = loginSchema.parse(await readJson(req));
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const key = `admin-login:${ip}:${input.email}`;
  const limit = await hit(key, 8, 15 * 60_000);
  if (!limit.allowed) {
    return errorResponse(429, "too_many_attempts", "Muitas tentativas. Aguarde alguns minutos e tente de novo.", {
      "Retry-After": String(limit.retryAfterSec),
    });
  }
  const user = await authenticate(input.email, input.password);
  if (!user) return errorResponse(401, "invalid_credentials", "E-mail ou senha incorretos.");
  if (!can(user.roles, "admin:access")) return errorResponse(403, "no_admin_access", "Esta conta não tem acesso ao portal da equipe.");
  await reset(key);
  await startSession(user.id, req.headers.get("user-agent"), "ADMIN");
  return json({ user: { id: user.id, name: user.name, roles: user.roles } });
});
