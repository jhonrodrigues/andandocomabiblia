import { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { json, readJson, route } from "@/lib/http";
import { requireApiCapability } from "@/modules/accounts/guards";
import { EBD_CHECKIN_KEY, EBD_CHECKIN_MODES, ebdCheckinStatus } from "@/modules/ebd/checkin-settings";
import { setSetting } from "@/modules/settings";

export const PUT = route(async (req: NextRequest) => {
  const actor = await requireApiCapability("users:manage");
  const { mode } = z.object({ mode: z.enum(EBD_CHECKIN_MODES) }).parse(await readJson(req, 4096));
  await setSetting(EBD_CHECKIN_KEY, mode);
  await db.auditLog.create({ data: { actorId: actor.id, action: "ebd.checkin.settings", entity: "Setting", entityId: EBD_CHECKIN_KEY, meta: { mode } } });
  return json(await ebdCheckinStatus());
});
