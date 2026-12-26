import { NextRequest } from "next/server";
import { z } from "zod";
import { json, readJson, route } from "@/lib/http";
import { requireApiUser } from "@/modules/accounts/guards";
import { removeSubscription, saveSubscription, subscribeSchema } from "@/modules/push/service";

export const POST = route(async (req: NextRequest) => {
  const user = await requireApiUser();
  await saveSubscription(user.id, subscribeSchema.parse(await readJson(req)), req.headers.get("user-agent"));
  return json({ ok: true }, 201);
});

export const DELETE = route(async (req: NextRequest) => {
  const user = await requireApiUser();
  const { endpoint } = z.object({ endpoint: z.string().min(1).max(1000) }).parse(await readJson(req));
  await removeSubscription(user.id, endpoint);
  return json({ ok: true });
});
