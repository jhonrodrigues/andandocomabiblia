import { json, route } from "@/lib/http";
import { requireApiCapability } from "@/modules/accounts/guards";
import { testConnection } from "@/modules/bible/editions-admin";

export const POST = route(async () => {
  const actor = await requireApiCapability("versions:manage");
  return json(await testConnection(actor.id));
});
