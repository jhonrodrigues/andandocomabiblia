import { json, route } from "@/lib/http";
import { requireApiUser } from "@/modules/accounts/guards";
import { completeDevotional } from "@/modules/medals/service";

export const POST = route(async () => {
  const user = await requireApiUser();
  await completeDevotional(user.id);
  return json({ ok: true });
});
