import { json, notFound, route } from "@/lib/http";
import { requireApiCapability } from "@/modules/accounts/guards";
import { deletePlan, getAdminPlanDetail } from "@/modules/plans/service";

type Ctx = { params: Promise<{ id: string }> };

export const GET = route<Ctx>(async (_req, { params }) => {
  await requireApiCapability("plan:manage");
  const detail = await getAdminPlanDetail((await params).id);
  if (!detail) throw notFound("Plano");
  return json(detail);
});

export const DELETE = route<Ctx>(async (_req, { params }) => {
  const user = await requireApiCapability("plan:manage");
  await deletePlan((await params).id, user.id);
  return json({ ok: true });
});
