import { json, route } from "@/lib/http";
import { endSession } from "@/modules/accounts/session";

export const POST = route(async () => {
  await endSession();
  return json({ ok: true });
});
