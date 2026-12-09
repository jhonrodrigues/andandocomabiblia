import { CAMPAIGN_TZ } from "./dates";

export function greeting(now: Date = new Date()): string {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: CAMPAIGN_TZ, hour: "2-digit", hour12: false }).format(now)) % 24;
  if (hour < 5) return "Boa noite";
  if (hour < 12) return "Bom dia";
  if (hour < 18) return "Boa tarde";
  return "Boa noite";
}
