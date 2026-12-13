import "server-only";
import { db } from "@/lib/db";
import { addDays, CAMPAIGN_TZ } from "@/lib/dates";
import { can } from "@/modules/accounts/permissions";
import { dailySeries } from "./dashboard-series";

type CountRow = { day: string; count: bigint };

export async function dashboardActivity(roles: Parameters<typeof can>[0], today: string, period: 7 | 30) {
  const start = addDays(today, 1 - period);
  const end = addDays(today, 1);
  const [reading, attendance] = await Promise.all([
    can(roles, "progress:read") ? db.$queryRaw<CountRow[]>`
      SELECT to_char(("readAt" AT TIME ZONE 'UTC') AT TIME ZONE ${CAMPAIGN_TZ}, 'YYYY-MM-DD') AS day, count(*) AS count
      FROM reading_progress
      WHERE "readAt" >= ((${start}::date::timestamp AT TIME ZONE ${CAMPAIGN_TZ}) AT TIME ZONE 'UTC')
        AND "readAt" < ((${end}::date::timestamp AT TIME ZONE ${CAMPAIGN_TZ}) AT TIME ZONE 'UTC')
      GROUP BY 1
    ` : null,
    can(roles, "ebd:read") ? db.$queryRaw<CountRow[]>`
      SELECT to_char(m.date, 'YYYY-MM-DD') AS day, count(*) AS count
      FROM ebd_attendances a JOIN ebd_meetings m ON m.id = a."meetingId"
      WHERE m.date >= ${start}::date AND m.date < ${end}::date
      GROUP BY 1
    ` : null,
  ]);
  return {
    reading: reading === null ? null : dailySeries(today, period, reading),
    attendance: attendance === null ? null : dailySeries(today, period, attendance),
  };
}
