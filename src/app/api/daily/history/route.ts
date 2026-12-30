import { campaignToday } from "@/lib/campaign";
import { json, route } from "@/lib/http";
import { requireApiUser } from "@/modules/accounts/guards";
import { listPastDays } from "@/modules/content/service";

export const GET = route(async () => {
  await requireApiUser();
  return json({ items: await listPastDays(campaignToday()) });
});
