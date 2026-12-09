import { json, route } from "@/lib/http";
import { campaignToday } from "@/lib/campaign";
import { requireApiCapability } from "@/modules/accounts/guards";
import { getMemberDetail } from "@/modules/admin/members";

type Ctx = { params: Promise<{ id: string }> };

export const GET = route<Ctx>(async (_req, { params }) => {
  const actor = await requireApiCapability("progress:read");
  return json(await getMemberDetail((await params).id, campaignToday(), actor.id));
});
