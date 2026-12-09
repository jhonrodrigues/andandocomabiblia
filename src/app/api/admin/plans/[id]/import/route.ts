import { NextRequest } from "next/server";
import { json, readJson, route } from "@/lib/http";
import { requireApiCapability } from "@/modules/accounts/guards";
import { importCalendar, importSchema } from "@/modules/plans/service";

type Ctx = { params: Promise<{ id: string }> };

export const POST = route<Ctx>(async (req: NextRequest, { params }) => {
  const actor = await requireApiCapability("plan:manage");
  return json(await importCalendar((await params).id, importSchema.parse(await readJson(req)), actor.id));
});
