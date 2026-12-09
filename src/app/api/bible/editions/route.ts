import { json, route } from "@/lib/http";
import { requireApiUser } from "@/modules/accounts/guards";
import { listActiveEditions } from "@/modules/bible/service";

export const GET = route(async () => {
  await requireApiUser();
  return json({ editions: await listActiveEditions() });
});
