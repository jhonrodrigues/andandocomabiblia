import { json, route } from "@/lib/http";
import { getBibleProviderStatus } from "@/integrations/bible";
import { requireApiCapability } from "@/modules/accounts/guards";

export const GET = route(async () => {
  await requireApiCapability("admin:access");
  return json({ bible: getBibleProviderStatus() });
});
