import { NextRequest } from "next/server";
import { json, readJson, route } from "@/lib/http";
import { requireApiCapability } from "@/modules/accounts/guards";
import { createPlan, createPlanSchema, listAdminPlans } from "@/modules/plans/service";

export const GET = route(async () => {
  await requireApiCapability("plan:manage");
  return json({ plans: await listAdminPlans() });
});

export const POST = route(async (req: NextRequest) => {
  const user = await requireApiCapability("plan:manage");
  const plan = await createPlan(createPlanSchema.parse(await readJson(req)), user.id);
  return json({ plan: { id: plan.id, title: plan.title } }, 201);
});
