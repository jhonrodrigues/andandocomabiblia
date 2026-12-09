import { NextRequest } from "next/server";
import { z } from "zod";
import { json, readJson, route } from "@/lib/http";
import { requireApiCapability } from "@/modules/accounts/guards";
import { registrationOpen, setSetting } from "@/modules/settings";

export const GET = route(async () => {
  await requireApiCapability("users:manage");
  return json({ registrationOpen: await registrationOpen() });
});

export const PUT = route(async (req: NextRequest) => {
  const actor = await requireApiCapability("users:manage");
  const body = z.object({ registrationOpen: z.boolean() }).parse(await readJson(req));
  await setSetting("registration_open", body.registrationOpen);
  const { db } = await import("@/lib/db");
  await db.auditLog.create({ data: { actorId: actor.id, action: "settings.registration", entity: "Setting", entityId: "registration_open", meta: body } });
  return json(body);
});
