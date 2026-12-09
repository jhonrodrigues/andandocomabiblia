import { NextRequest } from "next/server";
import { errorResponse, json, readJson, route } from "@/lib/http";
import { hit } from "@/lib/rate-limit";
import { registerMember, registerSchema } from "@/modules/accounts/service";
import { startSession } from "@/modules/accounts/session";

export const POST = route(async (req: NextRequest) => {
  const input = registerSchema.parse(await readJson(req));
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const limit = await hit(`register:${ip}`, 10, 60 * 60_000);
  if (!limit.allowed) {
    return errorResponse(429, "too_many_attempts", "Muitos cadastros em pouco tempo. Tente mais tarde.", {
      "Retry-After": String(limit.retryAfterSec),
    });
  }
  const user = await registerMember(input);
  await startSession(user.id, req.headers.get("user-agent"));
  return json({ user: { id: user.id, name: user.name, roles: user.roles } }, 201);
});
