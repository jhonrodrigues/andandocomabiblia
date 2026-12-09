import { NextRequest } from "next/server";
import { json, readJson, route } from "@/lib/http";
import { requireApiCapability } from "@/modules/accounts/guards";
import { openSession, openSessionSchema } from "@/modules/ebd/service";

export const POST = route(async (req: NextRequest) => {
  const actor = await requireApiCapability("ebd:manage");
  const s = await openSession(actor, openSessionSchema.parse(await readJson(req)));
  return json({ id: s.id }, 201);
});
