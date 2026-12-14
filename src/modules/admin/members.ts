import "server-only";
import { z } from "zod";
import { db } from "@/lib/db";
import { adminPagination } from "./pagination";
import { notFound } from "@/lib/http";
import { fromDateOnly, isDateOnly, toDateOnly } from "@/lib/dates";
import { getCurrentPublishedPlan, type MemberPlan } from "@/modules/plans/service";
import { chapterKey, computeBestStreak, computeDays, computeOnTimeDates, computeStreak } from "@/modules/reading/progress-calc";

// Estas funções expõem dados privados de leitura e presença. O chamador DEVE ter validado a
// capacidade `progress:read` no servidor (ver guards.requireApiCapability / requirePageCapability).

export const memberFilterSchema = z.object({
  q: z.string().trim().max(60).optional(),
  from: z.string().refine(isDateOnly).optional(),
  to: z.string().refine(isDateOnly).optional(),
  planId: z.string().uuid().optional(),
  slot: z.enum(["MORNING", "EVENING"]).optional(),
});
export type MemberFilter = z.infer<typeof memberFilterSchema>;

export interface MemberRow {
  id: string;
  name: string;
  chapters: number;
  days: number;
  streak: number;
  bestStreak: number;
  presences: number;
  devotionals: number;
  medals: number;
}

/** Plano do filtro (publicado) ou o plano atual. */
async function planFor(planId?: string): Promise<MemberPlan | null> {
  if (!planId) return getCurrentPublishedPlan();
  const plan = await db.readingPlan.findUnique({ where: { id: planId } });
  if (!plan?.publishedRevisionId) return null;
  const rows = await db.planRevisionChapter.findMany({ where: { revisionId: plan.publishedRevisionId } });
  const byDate = new Map<string, MemberPlan["days"][number]>();
  for (const r of rows.sort((a, b) => +a.date - +b.date || a.position - b.position)) {
    const date = toDateOnly(r.date);
    const day = byDate.get(date) ?? { date, chapters: [] };
    day.chapters.push({ bookId: r.bookId, chapter: r.chapter, position: r.position, reference: "" });
    byDate.set(date, day);
  }
  return { id: plan.id, title: plan.title, startDate: toDateOnly(plan.startDate), durationDays: plan.durationDays, days: [...byDate.values()] };
}

export async function listMemberProgressPage(filter: MemberFilter | string, today: string, page: unknown, sort: unknown = undefined) {
  const f: MemberFilter = typeof filter === "string" ? { q: filter } : filter;
  const where = { isActive: true, roles: { has: "MEMBER" as const }, ...(f.q ? { name: { contains: f.q, mode: "insensitive" as const } } : {}) };
  const pagination = adminPagination(await db.user.count({ where }), page);
  const order = sort === "name-desc" ? { name: "desc" as const } : sort === "recent" ? { createdAt: "desc" as const } : sort === "oldest" ? { createdAt: "asc" as const } : { name: "asc" as const };
  const users = await db.user.findMany({
    where,
    orderBy: [order, { id: "asc" }],
    skip: pagination.skip,
    take: pagination.pageSize,
    select: { id: true, name: true },
  });
  return { pagination, rows: users.length ? await memberProgressRows(users, f, today) : [] };
}

export async function listMemberProgress(filter: MemberFilter | string, today: string): Promise<MemberRow[]> {
  return (await listMemberProgressPage(filter, today, "1")).rows;
}

async function memberProgressRows(users: { id: string; name: string }[], f: MemberFilter, today: string): Promise<MemberRow[]> {
  const ids = users.map((u) => u.id);
  const dateRange = { ...(f.from ? { gte: fromDateOnly(f.from) } : {}), ...(f.to ? { lte: fromDateOnly(f.to) } : {}) };

  const [plan, attendance, devotional, medal] = await Promise.all([
    planFor(f.planId),
    db.ebdAttendance.groupBy({
      by: ["userId"],
      where: { userId: { in: ids }, meeting: { date: dateRange }, ...(f.slot ? { session: { slot: f.slot } } : {}) },
      _count: { _all: true },
    }),
    db.devotionalCompletion.groupBy({ by: ["userId"], where: { userId: { in: ids }, date: dateRange }, _count: { _all: true } }),
    db.userMedal.groupBy({ by: ["userId"], where: { userId: { in: ids } }, _count: { _all: true } }),
  ]);
  const devotionals = new Map(devotional.map((a) => [a.userId, a._count._all]));
  const medals = new Map(medal.map((a) => [a.userId, a._count._all]));
  const extras = (id: string) => ({ devotionals: devotionals.get(id) ?? 0, medals: medals.get(id) ?? 0 });
  const presences = new Map(attendance.map((a) => [a.userId, a._count._all]));
  if (!plan) return users.map((u) => ({ id: u.id, name: u.name, chapters: 0, days: 0, streak: 0, bestStreak: 0, presences: presences.get(u.id) ?? 0, ...extras(u.id) }));

  const rows = await db.readingProgress.findMany({
    where: { planId: plan.id, userId: { in: ids }, date: dateRange },
    select: { userId: true, date: true, bookId: true, chapter: true, readAt: true },
  });
  const byUser = new Map<string, typeof rows>();
  for (const r of rows) byUser.set(r.userId, [...(byUser.get(r.userId) ?? []), r]);
  const days = plan.days.filter((d) => (!f.from || d.date >= f.from) && (!f.to || d.date <= f.to));
  return users.map((u) => {
    const mine = byUser.get(u.id) ?? [];
    const keys = new Set(mine.map((r) => chapterKey(toDateOnly(r.date), r.bookId, r.chapter)));
    const onTime = computeOnTimeDates(days, mine);
    const complete = new Set(computeDays(days, keys).filter((d) => d.complete).map((d) => d.date));
    return { id: u.id, name: u.name, chapters: keys.size, days: complete.size, streak: computeStreak(onTime, today), bestStreak: computeBestStreak(onTime), presences: presences.get(u.id) ?? 0, ...extras(u.id) };
  });
}

export async function getMemberDetail(memberId: string, today: string, actorId: string) {
  const user = await db.user.findFirst({ where: { id: memberId, isActive: true }, select: { id: true, name: true } });
  if (!user) throw notFound("Membro");
  const plan = await getCurrentPublishedPlan();
  const [rows, attendances] = await Promise.all([
    plan ? db.readingProgress.findMany({ where: { planId: plan.id, userId: user.id } }) : Promise.resolve([]),
    db.ebdAttendance.findMany({ where: { userId: user.id }, include: { meeting: true, session: true }, orderBy: { meeting: { date: "desc" } } }),
  ]);
  const keys = new Set(rows.map((r) => chapterKey(toDateOnly(r.date), r.bookId, r.chapter)));
  const calc = plan ? computeDays(plan.days, keys) : [];
  const complete = new Set(calc.filter((d) => d.complete).map((d) => d.date));
  await db.auditLog.create({ data: { actorId, action: "member.progress.view", entity: "User", entityId: user.id } });
  return {
    id: user.id,
    name: user.name,
    stats: { chapters: rows.length, days: complete.size, streak: computeStreak(computeOnTimeDates(plan?.days ?? [], rows), today), presences: attendances.length },
    days: (plan?.days ?? []).map((d, i) => ({
      date: d.date,
      title: d.chapters.map((c) => c.reference).join(" · "),
      done: calc[i].done,
      total: calc[i].total,
      complete: calc[i].complete,
    })),
    attendances: attendances.map((a) => ({ id: a.id, title: a.meeting.title, date: toDateOnly(a.meeting.date), slot: a.session.slot, checkedInAt: a.checkedInAt.toISOString() })),
  };
}

export async function adminOverview() {
  const [plans, editions, members, sessions] = await Promise.all([
    db.readingPlan.count(),
    db.bibleEdition.count({ where: { isActive: true } }),
    db.user.count({ where: { isActive: true, roles: { has: "MEMBER" } } }),
    db.ebdAttendance.count(),
  ]);
  return { plans, editions, members, presences: sessions };
}
