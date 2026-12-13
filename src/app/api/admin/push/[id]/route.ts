import { json, route } from "@/lib/http";
import { requireApiCapability } from "@/modules/accounts/guards";
import { cancelBroadcast } from "@/modules/push/broadcast";

export const DELETE = route<{ params: Promise<{ id: string }> }>(async (_req, { params }) => {
  const actor = await requireApiCapability("plan:manage");
  await cancelBroadcast(actor.id, (await params).id);
  return json({ ok: true });
});
