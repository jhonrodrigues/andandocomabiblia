import { NextRequest } from "next/server";
import { HttpError, json, route } from "@/lib/http";
import { hit } from "@/lib/rate-limit";
import { requireApiCapability } from "@/modules/accounts/guards";
import { uploadMaterial, uploadQuerySchema } from "@/modules/ebd/materials";

export const runtime = "nodejs";

// Como o upload de vídeo, esta rota fica fora do proxy Next para não passar pelo buffer de 10 MB;
// autenticação, autorização, Host e origem continuam validados aqui.
export const POST = route(async (req: NextRequest) => {
  const actor = await requireApiCapability("ebd:lessons");
  const q = uploadQuerySchema.parse(Object.fromEntries(req.nextUrl.searchParams));
  const limit = await hit(`ebd-material:${actor.id}`, 40, 60 * 60_000);
  if (!limit.allowed) throw new HttpError(429, "material_rate_limit", "Muitos envios. Tente novamente mais tarde.");
  const m = await uploadMaterial(actor, q.lesson, q.name, req.body, req.headers.get("content-length"));
  return json({ id: m.id }, 201);
});
