import "server-only";
import { campaignToday } from "@/lib/campaign";
import { longDate } from "@/lib/dates";
import { getSetting } from "@/modules/settings";

export const EBD_CHECKIN_KEY = "ebd_checkin_mode";
export const EBD_CHECKIN_START = "2027-01-03";
export const EBD_CHECKIN_MODES = ["scheduled", "enabled", "disabled"] as const;

export async function ebdCheckinStatus() {
  const mode = await getSetting<(typeof EBD_CHECKIN_MODES)[number]>(EBD_CHECKIN_KEY, "scheduled");
  const enabled = mode === "enabled" || (mode === "scheduled" && campaignToday() >= EBD_CHECKIN_START);
  return {
    mode,
    enabled,
    message: enabled ? "Check-in liberado com QR válido." : mode === "scheduled"
      ? `Check-in disponível a partir de ${longDate(EBD_CHECKIN_START)}.`
      : "Check-in da EBD desativado no momento.",
  };
}
