import { NextRequest } from "next/server";
import { z } from "zod";
import { errorResponse, json, readJson, route } from "@/lib/http";
import { hit } from "@/lib/rate-limit";
import { requireApiUser } from "@/modules/accounts/guards";
import { rateLesson, rateSchema } from "@/modules/ebd/ratings";

type Ctx = { params: Promise<{ id: string }> };

export const PUT = route<Ctx>(async (req: NextRequest, { params }) => {
  const user = await requireApiUser();
  const limit = await hit(`ebd-rating:${user.id}`, 30, 10 * 60_000);
  if (!limit.allowed) return errorResponse(429, "too_many_attempts", "Muitas tentativas. Aguarde um instante.", { "Retry-After": String(limit.retryAfterSec) });
  await rateLesson(user.id, z.string().uuid().parse((await params).id), rateSchema.parse(await readJson(req)));
  return json({ ok: true });
});
