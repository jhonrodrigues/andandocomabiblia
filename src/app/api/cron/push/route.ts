import { NextRequest } from "next/server";
import { json, route } from "@/lib/http";
import { assertCronAuthorized, sendDueReminders } from "@/modules/push/service";

// Chamado por um agendador externo a cada minuto: Authorization: Bearer $CRON_SECRET.
export const POST = route(async (req: NextRequest) => {
  assertCronAuthorized(req.headers.get("authorization"));
  return json(await sendDueReminders());
});
