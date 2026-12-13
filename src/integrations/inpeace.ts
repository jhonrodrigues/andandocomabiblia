import "server-only";
import { z } from "zod";
import { HttpError } from "@/lib/http";

const identitySchema = z.object({
  id_inpeace: z.string().min(1).max(200),
  nome: z.string().trim().min(1).max(200),
  email: z.string().trim().toLowerCase().email().max(160),
  is_member: z.boolean(),
  pessoa_id: z.string().uuid().nullable(),
});

const tokenSchema = z.object({ access_token: z.string().min(1) });
const base = "https://externa-api.lagoinha.app";

export class InpeaceRateLimitError extends HttpError {
  readonly retryAfter: string | undefined;
  constructor(response: Response) {
    super(429, "inpeace_rate_limited", "Muitas tentativas. Aguarde e tente novamente.");
    const retry = response.headers.get("Retry-After");
    this.retryAfter = retry && /^\d{1,8}$/.test(retry) ? retry : undefined;
  }
}

export async function loginInpeace(email: string, password: string, ip: string, apiKey: string) {
  try {
    const login = await fetch(`${base}/login`, {
      method: "POST",
      headers: { "X-API-KEY": apiKey, "X-Cliente-IP": ip, "Content-Type": "application/json" },
      body: JSON.stringify({ email, senha: password }),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(30_000),
    });
    if (login.status === 401) throw new HttpError(401, "invalid_credentials", "Não foi possível entrar. Confira seus dados e tente novamente.");
    if (login.status === 429) throw new InpeaceRateLimitError(login);
    if (!login.ok) throw new HttpError(503, "inpeace_unavailable", "Entrada indisponível. Tente novamente em instantes.");
    const token = tokenSchema.parse(await login.json()).access_token;
    const me = await fetch(`${base}/me`, {
      headers: { "X-API-KEY": apiKey, Authorization: `Bearer ${token}` },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(30_000),
    });
    if (me.status === 429) throw new InpeaceRateLimitError(me);
    if (!me.ok) throw new HttpError(503, "inpeace_unavailable", "Entrada indisponível. Tente novamente em instantes.");
    return identitySchema.parse(await me.json());
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(503, "inpeace_unavailable", "Entrada indisponível. Tente novamente em instantes.");
  }
}
