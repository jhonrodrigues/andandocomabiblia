import { NextRequest } from "next/server";
import { json, readJson, route } from "@/lib/http";
import { requireApiCapability } from "@/modules/accounts/guards";
import { communitySchema, getCommunity, saveCommunity } from "@/modules/content/service";

export const GET = route(async () => {
  await requireApiCapability("plan:manage");
  return json(await getCommunity());
});

export const PUT = route(async (req: NextRequest) => {
  const actor = await requireApiCapability("plan:manage");
  await saveCommunity(actor.id, communitySchema.parse(await readJson(req)));
  return json({ ok: true });
});
