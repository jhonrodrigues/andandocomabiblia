import { json, route } from "@/lib/http";
import { requireApiUser } from "@/modules/accounts/guards";
import { myNotebook } from "@/modules/ebd/study";

export const GET = route(async () => {
  const user = await requireApiUser();
  return json({ notes: await myNotebook(user.id) });
});
