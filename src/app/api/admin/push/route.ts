import { NextRequest } from "next/server";
import { json, readJson, route } from "@/lib/http";
import { requireApiCapability } from "@/modules/accounts/guards";
import { broadcastSchema, createBroadcast } from "@/modules/push/broadcast";

export const POST = route(async (req: NextRequest) => {
  const actor = await requireApiCapability("plan:manage");
  return json(await createBroadcast(actor.id, broadcastSchema.parse(await readJson(req))), 201);
});
