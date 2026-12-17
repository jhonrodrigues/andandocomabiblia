import { json, route } from "@/lib/http";
import { requireApiUser } from "@/modules/accounts/guards";
import { getCommunity } from "@/modules/content/service";

export const GET = route(async () => {
  await requireApiUser();
  return json(await getCommunity());
});
