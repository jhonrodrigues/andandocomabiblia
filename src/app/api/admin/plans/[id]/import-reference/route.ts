import { json, route } from "@/lib/http";
import { requireApiCapability } from "@/modules/accounts/guards";
import { importReferenceCalendar } from "@/modules/plans/service";

type Ctx = { params: Promise<{ id: string }> };

export const POST = route<Ctx>(async (_req, { params }) => {
  const user = await requireApiCapability("plan:manage");
  return json(await importReferenceCalendar((await params).id, user.id));
});
