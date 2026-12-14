import { NextRequest } from "next/server";
import { json, route } from "@/lib/http";
import { sendDueBroadcasts } from "@/modules/push/broadcast";
import { sendEbdReminders } from "@/modules/ebd/study";
import { assertCronAuthorized, sendDueReminders } from "@/modules/push/service";

// Chamado por um agendador externo a cada minuto: Authorization: Bearer $CRON_SECRET.
export const POST = route(async (req: NextRequest) => {
  assertCronAuthorized(req.headers.get("authorization"));
  const [reminders, broadcasts, ebd] = await Promise.all([sendDueReminders(), sendDueBroadcasts(), sendEbdReminders()]);
  return json({ ...reminders, broadcasts, ebd });
});
