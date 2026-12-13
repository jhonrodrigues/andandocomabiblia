import { isIP } from "node:net";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { errorResponse, json, readJson, route } from "@/lib/http";
import { hit } from "@/lib/rate-limit";
import { loginInpeace } from "@/integrations/inpeace";
import { requireAdminApiUser } from "@/modules/accounts/guards";
import { authenticate, loginSchema } from "@/modules/accounts/service";

export const POST = route(async (req) => {
  const actor = await requireAdminApiUser();
  if (process.env.ADMIN_INPEACE_ONLY === "true") return errorResponse(403, "link_closed", "Vinculação por senha local encerrada.");
  const input = loginSchema.extend({ localPassword: z.string().min(1).max(200) }).parse(await readJson(req, 4096));
  const ip = process.env.INPEACE_TRUST_REAL_IP === "true" ? req.headers.get("x-real-ip")?.trim() : undefined;
  const key = process.env.LAGOINHA_API_KEY;
  if (!key || !ip || !isIP(ip)) return errorResponse(503, "unavailable", "Vinculação indisponível.");
  const limit = await hit(`admin-link:${actor.id}`, 8, 15 * 60_000);
  if (!limit.allowed) return errorResponse(429, "rate_limited", "Aguarde antes de tentar novamente.", { "Retry-After": String(limit.retryAfterSec) });
  if ((await authenticate(actor.email, input.localPassword))?.id !== actor.id) return errorResponse(401, "invalid_credentials", "Confira a senha local do portal.");
  const { id_inpeace } = await loginInpeace(input.email, input.password, ip, key);
  try {
    const updated = await db.user.updateMany({ where: { id: actor.id, isActive: true, OR: [{ adminInpeaceId: null }, { adminInpeaceId: id_inpeace }] }, data: { adminInpeaceId: id_inpeace } });
    if (updated.count) return json({ ok: true });
  } catch (error) {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") throw error;
  }
  return errorResponse(409, "link_conflict", "Não foi possível vincular. Fale com a equipe responsável pelo portal.");
});
