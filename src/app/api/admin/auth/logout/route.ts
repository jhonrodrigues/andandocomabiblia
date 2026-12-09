import { json, route } from "@/lib/http";
import { requireAdminApiUser } from "@/modules/accounts/guards";
import { endSession } from "@/modules/accounts/session";

export const POST = route(async () => {
  await requireAdminApiUser();
  await endSession("ADMIN");
  return json({ ok: true });
});
