import { json, route } from "@/lib/http";
import { requireApiCapability } from "@/modules/accounts/guards";
import { closeSession } from "@/modules/ebd/service";

type Ctx = { params: Promise<{ id: string }> };

export const POST = route<Ctx>(async (_req, { params }) => {
  const actor = await requireApiCapability("ebd:manage");
  await closeSession(actor, (await params).id);
  return json({ ok: true });
});
