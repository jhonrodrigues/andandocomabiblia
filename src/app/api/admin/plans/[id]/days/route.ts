import { NextRequest } from "next/server";
import { json, readJson, route } from "@/lib/http";
import { requireApiCapability } from "@/modules/accounts/guards";
import { saveDaySchema, saveDraftDay } from "@/modules/plans/service";

type Ctx = { params: Promise<{ id: string }> };

export const PUT = route<Ctx>(async (req: NextRequest, { params }) => {
  const user = await requireApiCapability("plan:manage");
  await saveDraftDay((await params).id, saveDaySchema.parse(await readJson(req)), user.id);
  return json({ ok: true });
});
