import { json, route } from "@/lib/http";
import { requireApiCapability } from "@/modules/accounts/guards";
import { resetUserPassword } from "@/modules/accounts/admin";

type Ctx = { params: Promise<{ id: string }> };

export const POST = route<Ctx>(async (_req, { params }) => {
  const actor = await requireApiCapability("users:manage");
  return json(await resetUserPassword(actor.id, (await params).id));
});
