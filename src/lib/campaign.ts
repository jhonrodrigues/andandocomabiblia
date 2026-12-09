import "server-only";
import { env, isProduction } from "@/lib/env";
import { todayInCampaignTz } from "@/lib/dates";

/** "Hoje" da campanha. CAMPAIGN_TODAY_OVERRIDE só vale fora de produção (dev/homologação). */
export function campaignToday(): string {
  const o = env().CAMPAIGN_TODAY_OVERRIDE;
  if (o && !isProduction()) return o;
  return todayInCampaignTz();
}

export const isDateOverridden = () => !!env().CAMPAIGN_TODAY_OVERRIDE && !isProduction();
