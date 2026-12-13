import { NextRequest } from "next/server";
import { errorResponse, json, readJson, route } from "@/lib/http";
import { hit, reset } from "@/lib/rate-limit";
import { can } from "@/modules/accounts/permissions";
import { authenticate, loginSchema } from "@/modules/accounts/service";
import { startSession } from "@/modules/accounts/session";
import { requestSurface } from "@/lib/request-surface";
import { loginInpeace } from "@/integrations/inpeace";
import { db } from "@/lib/db";
import { isIP } from "node:net";

export const POST = route(async (req: NextRequest) => {
  if ((await requestSurface()) !== "ADMIN") return errorResponse(404, "not_found", "Não encontrado.");
  const body = await readJson(req, 4096) as { method?: unknown } | null;
  const external = body?.method === "inpeace";
  if (!external && process.env.ADMIN_INPEACE_ONLY === "true") return errorResponse(403, "inpeace_required", "Use o cadastro da carteirinha para entrar.");
  const input = loginSchema.parse(body);
  const trustedIp = process.env.INPEACE_TRUST_REAL_IP === "true" ? req.headers.get("x-real-ip")?.trim() : undefined;
  const apiKey = process.env.LAGOINHA_API_KEY;
  if (external && (!trustedIp || !isIP(trustedIp) || !apiKey)) return errorResponse(503, "unavailable", "Entrada indisponível. Tente novamente mais tarde.");
  const ip = trustedIp ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const key = `admin-login:${ip}:${input.email}`;
  const limit = await hit(key, 8, 15 * 60_000);
  if (!limit.allowed) {
    return errorResponse(429, "too_many_attempts", "Muitas tentativas. Aguarde alguns minutos e tente de novo.", {
      "Retry-After": String(limit.retryAfterSec),
    });
  }
  const user = external
    ? await db.user.findUnique({ where: { adminInpeaceId: (await loginInpeace(input.email, input.password, ip, apiKey!)).id_inpeace } })
    : await authenticate(input.email, input.password);
  if (!user) return errorResponse(401, "invalid_credentials", "E-mail ou senha incorretos.");
  if (!user.isActive || !can(user.roles, "admin:access")) return errorResponse(403, "no_admin_access", "Esta conta não tem acesso ao portal da equipe.");
  await reset(key);
  await startSession(user.id, req.headers.get("user-agent"), "ADMIN", external ? user.adminInpeaceId : null);
  return json({ user: { id: user.id, name: user.name, roles: user.roles } });
});
