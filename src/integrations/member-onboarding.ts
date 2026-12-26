import "server-only";
import { isIP } from "node:net";
import { z } from "zod";
import { errorResponse, json, readJson, route } from "@/lib/http";
import { hit } from "@/lib/rate-limit";
import { registrationOpen } from "@/modules/settings";
import { emailSchema } from "@/modules/accounts/service";

const name = z.string().trim().max(120).refine((s) => (s.match(/\p{L}/gu) ?? []).length >= 2);
const digits = (s: string) => s.replace(/\D/g, "");
function validCpf(s: string) {
  if (!/^\d{11}$/.test(s) || /^(\d)\1+$/.test(s)) return false;
  return [9, 10].every((n) => {
    const sum = [...s.slice(0, n)].reduce((total, d, i) => total + Number(d) * (n + 1 - i), 0);
    return ((sum * 10) % 11) % 10 === Number(s[n]);
  });
}
const recovery = z.object({ email: emailSchema });
const registration = z.object({
  nome: name, sobrenome: name,
  data_nascimento: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((s) => {
    const date = new Date(s);
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === s && date <= new Date();
  }),
  sexo: z.enum(["M", "F"]),
  cpf: z.string().regex(/^[\d.\- ]{11,20}$/).transform(digits).refine(validCpf),
  telefone: z.string().regex(/^[\d()\- ]{11,24}$/).transform(digits).refine((s) => /^[1-9]\d9\d{8}$/.test(s)),
  email: emailSchema,
  senha: z.string().min(8).max(200).regex(/[A-Z]/).regex(/[a-z]/).regex(/\d/).regex(/[@$!%*?&#/.]/),
  aceite_termos: z.literal(true),
});
type Action = "cadastro" | "esqueci-senha";
const unavailable = () => errorResponse(503, "unavailable", "Serviço indisponível no momento. Tente novamente mais tarde.");

export async function sendMemberRequest(action: Action, payload: object, ip: string, key: string) {
  try {
    const res = await fetch(`https://externa-api.lagoinha.app/${action}`, {
      method: "POST", cache: "no-store", redirect: "error",
      headers: { "X-API-KEY": key, "X-Cliente-IP": ip, "Content-Type": "application/json" },
      body: JSON.stringify(payload), signal: AbortSignal.timeout(action === "cadastro" ? 90_000 : 30_000),
    });
    if (res.status === 429) {
      const retry = res.headers.get("Retry-After");
      return errorResponse(429, "rate_limited", "Muitas tentativas. Aguarde antes de tentar novamente.", retry && /^\d{1,8}$/.test(retry) ? { "Retry-After": retry } : undefined);
    }
    if (res.status === 422 && action === "esqueci-senha") return errorResponse(422, "invalid_fields", "Confira o e-mail informado.");
    if (![200, 201, 409, 422].includes(res.status)) return unavailable();
    const body = await res.json().catch(() => null);
    if (action === "esqueci-senha" && res.status === 200 && body?.ok === true) return json({ ok: true });
    if (action === "cadastro") {
      if (res.status === 201 && body?.resultado === "criado") return json({ ok: true }, 201);
      if (res.status === 409) return body?.resultado === "ja_existe"
        ? errorResponse(409, "account_exists", "Já existe um cadastro. Entre ou recupere sua senha.")
        : errorResponse(409, "registration_pending", "Este cadastro pode estar em andamento. Aguarde antes de tentar novamente.");
      if (res.status === 422) return invalidFields(Array.isArray(body?.campos) ? body.campos : []);
    }
    return unavailable();
  } catch {
    return unavailable();
  }
}

function invalidFields(fields: unknown[]) {
  const allowed = Object.keys(registration.shape);
  const safe = [...new Set(fields.filter((field): field is string => typeof field === "string" && allowed.includes(field)))];
  return json({ error: { code: "invalid_fields", message: "Confira os dados informados.", fields: safe } }, 422);
}

export function memberOnboardingRoute(action: Action) {
  return route(async (req) => {
    const key = process.env.LAGOINHA_API_KEY;
    const ip = process.env.INPEACE_TRUST_REAL_IP === "true" ? req.headers.get("x-real-ip")?.trim() : undefined;
    if (!key || !ip || !isIP(ip)) return unavailable();
    const input = (action === "cadastro" ? registration : recovery).safeParse(await readJson(req, 4096));
    if (!input.success) return invalidFields(input.error.issues.map((issue) => issue.path[0]));
    // No culto, muitas pessoas se cadastram pelo mesmo IP do Wi-Fi da igreja.
    const limit = await hit(`member-onboarding:${action}:${ip}`, action === "cadastro" ? 120 : 20, 3_600_000);
    if (!limit.allowed) return errorResponse(429, "rate_limited", "Muitas tentativas. Aguarde antes de tentar novamente.", { "Retry-After": String(limit.retryAfterSec) });
    if (action === "cadastro" && !(await registrationOpen())) return errorResponse(403, "registration_closed", "Novos cadastros estão fechados. Fale com a equipe da igreja.");
    return sendMemberRequest(action, input.data, ip, key);
  });
}
