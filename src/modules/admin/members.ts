import "server-only";
import { db } from "@/lib/db";
import { notFound } from "@/lib/http";
import { toDateOnly } from "@/lib/dates";
import { getCurrentPublishedPlan } from "@/modules/plans/service";
import { chapterKey, computeDays, computeStreak } from "@/modules/reading/progress-calc";

// Estas funções expõem dados privados de leitura. O chamador DEVE ter validado
// a capacidade `progress:read` no servidor (ver guards.requireApiCapability).

export interface MemberRow {
  id: string;
  name: string;
  chapters: number;
  days: number;
  streak: number;
}

export async function listMemberProgress(query: string, today: string): Promise<MemberRow[]> {
  const q = query.trim().slice(0, 60);
  const users = await db.user.findMany({
    where: { isActive: true, roles: { has: "MEMBER" }, ...(q ? { name: { contains: q, mode: "insensitive" } } : {}) },
    orderBy: { name: "asc" },
    take: 100,
    select: { id: true, name: true },
  });
  const plan = await getCurrentPublishedPlan();
  if (!plan || users.length === 0) return users.map((u) => ({ id: u.id, name: u.name, chapters: 0, days: 0, streak: 0 }));
  const rows = await db.readingProgress.findMany({
    where: { planId: plan.id, userId: { in: users.map((u) => u.id) } },
    select: { userId: true, date: true, bookId: true, chapter: true },
  });
  const byUser = new Map<string, Set<string>>();
  for (const r of rows) {
    const set = byUser.get(r.userId) ?? new Set<string>();
    set.add(chapterKey(toDateOnly(r.date), r.bookId, r.chapter));
    byUser.set(r.userId, set);
  }
  return users.map((u) => {
    const keys = byUser.get(u.id) ?? new Set<string>();
    const calc = computeDays(plan.days, keys);
    const complete = new Set(calc.filter((d) => d.complete).map((d) => d.date));
    return { id: u.id, name: u.name, chapters: keys.size, days: complete.size, streak: computeStreak(complete, today) };
  });
}

export async function getMemberDetail(memberId: string, today: string, actorId: string) {
  const user = await db.user.findFirst({ where: { id: memberId, isActive: true }, select: { id: true, name: true } });
  if (!user) throw notFound("Membro");
  const plan = await getCurrentPublishedPlan();
  const rows = plan ? await db.readingProgress.findMany({ where: { planId: plan.id, userId: user.id } }) : [];
  const keys = new Set(rows.map((r) => chapterKey(toDateOnly(r.date), r.bookId, r.chapter)));
  const calc = plan ? computeDays(plan.days, keys) : [];
  const complete = new Set(calc.filter((d) => d.complete).map((d) => d.date));
  await db.auditLog.create({
    data: { actorId, action: "member.progress.view", entity: "User", entityId: user.id },
  });
  return {
    id: user.id,
    name: user.name,
    stats: { chapters: rows.length, days: complete.size, streak: computeStreak(complete, today) },
    days: (plan?.days ?? []).map((d, i) => ({
      date: d.date,
      title: d.chapters.map((c) => c.reference).join(" · "),
      done: calc[i].done,
      total: calc[i].total,
      complete: calc[i].complete,
    })),
  };
}

export async function adminOverview() {
  const [plans, editions, members] = await Promise.all([
    db.readingPlan.count(),
    db.bibleEdition.count({ where: { isActive: true } }),
    db.user.count({ where: { isActive: true, roles: { has: "MEMBER" } } }),
  ]);
  return { plans, editions, members };
}
