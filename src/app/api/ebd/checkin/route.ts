import { NextRequest } from "next/server";
import { z } from "zod";
import { errorResponse, json, readJson, route } from "@/lib/http";
import { hit } from "@/lib/rate-limit";
import { requireApiUser } from "@/modules/accounts/guards";
import { confirmAttendance } from "@/modules/ebd/service";
import { awardMedals } from "@/modules/medals/service";

export const POST = route(async (req: NextRequest) => {
  const user = await requireApiUser();
  const { token } = z.object({ token: z.string().min(1).max(100) }).parse(await readJson(req));
  const limit = await hit(`ebd:${user.id}`, 20, 10 * 60_000);
  if (!limit.allowed) return errorResponse(429, "too_many_attempts", "Muitas tentativas. Aguarde um instante.", { "Retry-After": String(limit.retryAfterSec) });
  const result = await confirmAttendance(user.id, token);
  await awardMedals(user.id);
  return json(result);
});
