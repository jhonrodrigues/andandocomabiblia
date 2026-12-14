import "server-only";
import { db } from "@/lib/db";
import { addDays, CAMPAIGN_TZ, diffDays } from "@/lib/dates";
import { can } from "@/modules/accounts/permissions";
import { computeStreak } from "@/modules/reading/progress-calc";
import { rankEngagement } from "./dashboard-series";

export type DashboardPeriod = 7 | 30 | "all";
type Metric = "reading" | "devotionals" | "medals" | "comments" | "likes" | "saves" | "morning" | "evening";
type Event = { id: string; day: string; metric: Metric; label: string | null; count: bigint };
const number = new Intl.NumberFormat("pt-BR");

export async function dashboardActivity(roles: Parameters<typeof can>[0], today: string, period: DashboardPeriod) {
  const progress = can(roles, "progress:read");
  const ebd = can(roles, "ebd:read");
  const start = period === "all" ? null : addDays(today, 1 - period);
  const end = addDays(today, 1);
  const [events, plan] = await Promise.all([
    (progress || ebd) ? db.$queryRaw<Event[]>`
      WITH bounds AS (
        SELECT COALESCE(((${start}::date::timestamp AT TIME ZONE ${CAMPAIGN_TZ}) AT TIME ZONE 'UTC'), '-infinity'::timestamp) AS lo,
               ((${end}::date::timestamp AT TIME ZONE ${CAMPAIGN_TZ}) AT TIME ZONE 'UTC') AS hi
      ), activity AS (
        SELECT "userId", (("readAt" AT TIME ZONE 'UTC') AT TIME ZONE ${CAMPAIGN_TZ})::date AS day, 'reading' AS metric, null::text AS label
        FROM reading_progress, bounds WHERE ${progress} AND "readAt" >= lo AND "readAt" < hi
        UNION ALL SELECT "userId", (("completedAt" AT TIME ZONE 'UTC') AT TIME ZONE ${CAMPAIGN_TZ})::date, 'devotionals', null
        FROM devotional_completions, bounds WHERE ${progress} AND "completedAt" >= lo AND "completedAt" < hi
        UNION ALL SELECT "userId", (("earnedAt" AT TIME ZONE 'UTC') AT TIME ZONE ${CAMPAIGN_TZ})::date, 'medals', key
        FROM user_medals, bounds WHERE ${progress} AND "earnedAt" >= lo AND "earnedAt" < hi
        UNION ALL SELECT "userId", (("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE ${CAMPAIGN_TZ})::date, 'comments', null
        FROM video_comments, bounds WHERE ${progress} AND "createdAt" >= lo AND "createdAt" < hi
        UNION ALL SELECT "userId", (("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE ${CAMPAIGN_TZ})::date, 'likes', null
        FROM video_likes, bounds WHERE ${progress} AND "createdAt" >= lo AND "createdAt" < hi
        UNION ALL SELECT "userId", (("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE ${CAMPAIGN_TZ})::date, 'saves', null
        FROM video_saves, bounds WHERE ${progress} AND "createdAt" >= lo AND "createdAt" < hi
        UNION ALL SELECT a."userId", m.date, CASE WHEN s.slot = 'MORNING' THEN 'morning' ELSE 'evening' END, null
        FROM ebd_attendances a JOIN ebd_meetings m ON m.id = a."meetingId" JOIN ebd_sessions s ON s.id = a."sessionId"
        WHERE ${ebd} AND m.date >= COALESCE(${start}::date, '-infinity'::date) AND m.date < ${end}::date
      )
      SELECT u.id, to_char(a.day, 'YYYY-MM-DD') AS day, a.metric, a.label, count(*) AS count
      FROM activity a JOIN users u ON u.id = a."userId"
      WHERE u."isActive" AND 'MEMBER' = ANY(u.roles)
      GROUP BY u.id, a.day, a.metric, a.label` : [],
    progress ? currentProgress(today) : null,
  ]);
  const active = new Map<string, { days: Set<string>; actions: number; medals: number }>();
  for (const event of events) {
    const row = active.get(event.id) ?? { days: new Set<string>(), actions: 0, medals: 0 };
    if (event.metric === "medals") row.medals += Number(event.count);
    else if (event.metric !== "likes" && event.metric !== "saves") {
      row.days.add(event.day);
      row.actions += Number(event.count);
    }
    active.set(event.id, row);
  }
  const participants = [...active].filter(([, row]) => row.days.size > 0);
  // Only load names for members who can finish in the top 10 by active days.
  const cutoff = participants.map(([, row]) => row.days.size).sort((a, b) => b - a)[9] ?? 1;
  const names = progress && participants.length ? await db.user.findMany({
    where: { id: { in: participants.filter(([, row]) => row.days.size >= cutoff).map(([id]) => id) }, isActive: true, roles: { has: "MEMBER" } },
    select: { id: true, name: true },
  }) : [];
  const totals: Record<Metric, number> = { reading: 0, devotionals: 0, medals: 0, comments: 0, likes: 0, saves: 0, morning: 0, evening: 0 };
  const medalCounts = new Map<string, number>();
  const bins = new Map<string, Partial<Record<Metric | "complete", number>>>();
  let firstDay = start ?? today;
  if (start === null) {
    for (const { day } of events) if (day < firstDay) firstDay = day;
    for (const day of plan?.completed ?? []) if (day < firstDay) firstDay = day;
  }
  const monthly = period === "all" && diffDays(firstDay, today) >= 30;
  for (let day = firstDay; day <= today; day = addDays(day, 1)) bins.set(monthly ? `${day.slice(0, 7)}-01` : day, {});
  for (const { day, metric, count, label } of events) {
    const n = Number(count);
    totals[metric] += n;
    const bin = bins.get(monthly ? `${day.slice(0, 7)}-01` : day)!;
    bin[metric] = (bin[metric] ?? 0) + n;
    if (metric === "medals" && label) medalCounts.set(label, (medalCounts.get(label) ?? 0) + n);
  }
  for (const day of plan?.completed ?? []) {
    const bin = day >= firstDay && bins.get(monthly ? `${day.slice(0, 7)}-01` : day);
    if (bin) bin.complete = (bin.complete ?? 0) + 1;
  }
  return {
    progress, ebd, start, monthly, totals, plan, medalCounts: [...medalCounts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])),
    participating: participants.length,
    rank: rankEngagement(names.map((user) => {
      const row = active.get(user.id)!;
      return { ...user, days: row.days.size, actions: row.actions, medals: row.medals };
    })),
    series: [...bins].map(([day, values]) => ({ day, values })),
  };
}

async function currentProgress(today: string) {
  const plan = await db.readingPlan.findFirst({ where: { isCurrent: true, publishedRevisionId: { not: null } }, select: { id: true, title: true, publishedRevisionId: true } });
  if (!plan) return null;
  const [scheduled, completed, members] = await Promise.all([
    db.planRevisionChapter.groupBy({ by: ["date"], where: { revisionId: plan.publishedRevisionId! } }),
    db.$queryRaw<{ id: string; day: string; timely: boolean }[]>`
      SELECT p."userId" AS id, to_char(c.date, 'YYYY-MM-DD') AS day,
        bool_and(((p."readAt" AT TIME ZONE 'UTC') AT TIME ZONE ${CAMPAIGN_TZ})::date BETWEEN c.date AND c.date + 1) AS timely
      FROM plan_revision_chapters c
      JOIN reading_progress p ON p."planId" = ${plan.id} AND p.date = c.date AND p."bookId" = c."bookId" AND p.chapter = c.chapter
      JOIN users u ON u.id = p."userId" AND u."isActive" AND 'MEMBER' = ANY(u.roles)
      WHERE c."revisionId" = ${plan.publishedRevisionId} AND c.date <= ${today}::date
        AND ((p."readAt" AT TIME ZONE 'UTC') AT TIME ZONE ${CAMPAIGN_TZ})::date <= ${today}::date
      GROUP BY p."userId", c.date HAVING count(*) = (
        SELECT count(*) FROM plan_revision_chapters d WHERE d."revisionId" = ${plan.publishedRevisionId} AND d.date = c.date
      )`,
    db.user.count({ where: { isActive: true, roles: { has: "MEMBER" } } }),
  ]);
  const byMember = new Map<string, { count: number; timely: Set<string> }>();
  for (const r of completed) {
    const entry = byMember.get(r.id) ?? { count: 0, timely: new Set<string>() };
    entry.count++;
    if (r.timely) entry.timely.add(r.day);
    byMember.set(r.id, entry);
  }
  const progress = [members - byMember.size, 0, 0, 0, 0, 0];
  const streak = [members - byMember.size, 0, 0, 0];
  for (const entry of byMember.values()) {
    const percentage = entry.count / scheduled.length;
    progress[percentage >= 1 ? 5 : percentage >= .75 ? 4 : percentage >= .5 ? 3 : percentage >= .25 ? 2 : 1]++;
    const days = computeStreak(entry.timely, today);
    streak[days >= 7 ? 3 : days >= 3 ? 2 : days >= 1 ? 1 : 0]++;
  }
  return { title: plan.title, completed: completed.map((row) => row.day), progress, streak };
}

export const dashboardNumber = (value: number) => number.format(value);
