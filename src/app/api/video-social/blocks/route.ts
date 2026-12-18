import { json, route } from "@/lib/http";
import { requireApiUser } from "@/modules/accounts/guards";
import { listBlocks } from "@/modules/video/social";

export const GET = route(async () => {
  const user = await requireApiUser();
  return json({ items: await listBlocks(user.id) });
});
