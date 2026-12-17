import { isIP } from "node:net";
import { type NextRequest } from "next/server";
import { errorResponse, HttpError, json, readJson, route } from "@/lib/http";
import { hit, reset } from "@/lib/rate-limit";
import { InpeaceRateLimitError, loginInpeace } from "@/integrations/inpeace";
import { loginSchema } from "@/modules/accounts/service";
import { provisionInpeaceUser } from "@/modules/accounts/inpeace";
import { createSession, startSession } from "@/modules/accounts/session";

export const POST = route(async (req: NextRequest) => {
  const input = loginSchema.parse(await readJson(req, 4096));
  const key = process.env.LAGOINHA_API_KEY;
  // Apenas proxy configurado para substituir X-Real-IP é confiável.
  const ip = process.env.INPEACE_TRUST_REAL_IP === "true" ? req.headers.get("x-real-ip")?.trim() : undefined;
  if (!key || !ip || !isIP(ip)) throw new HttpError(503, "inpeace_not_configured", "Entrada indisponível. Tente novamente mais tarde.");
  const limitKey = `inpeace:${ip}:${input.email}`;
  const limit = await hit(limitKey, 8, 15 * 60_000);
  if (!limit.allowed) return errorResponse(429, "too_many_attempts", "Muitas tentativas. Aguarde e tente novamente.", { "Retry-After": String(limit.retryAfterSec) });
  let identity;
  try {
    identity = await loginInpeace(input.email, input.password, ip, key);
  } catch (error) {
    if (error instanceof InpeaceRateLimitError) return errorResponse(error.status, error.code, error.message, error.retryAfter ? { "Retry-After": error.retryAfter } : undefined);
    throw error;
  }
  const user = await provisionInpeaceUser(identity);
  await reset(limitKey);
  const profile = { id: user.id, name: user.name, roles: user.roles };
  if (req.headers.get("x-acb-client") === "app") {
    const { token } = await createSession(user.id, req.headers.get("user-agent"));
    return json({ user: profile, token });
  }
  await startSession(user.id, req.headers.get("user-agent"));
  return json({ user: profile });
});
