import "server-only";
import { db } from "@/lib/db";
import { badRequest, notFound } from "@/lib/http";
import { campaignNow } from "@/lib/campaign";
import { fromDateOnly, isDateOnly, toDateOnly } from "@/lib/dates";
import { getCurrentPublishedPlan, type MemberPlan } from "@/modules/plans/service";
import { chapterKey, computeBestStreak, computeDays, computeOnTimeDates, computeStreak, type DayProgress } from "./progress-calc";

export interface MemberProgress {
  plan: MemberPlan;
  days: (DayProgress & { chapters: { bookId: number; chapter: number; reference: string; read: boolean }[] })[];
  doneKeys: Set<string>;
  stats: { chaptersRead: number; daysComplete: number; streak: number; bestStreak: number };
}

/** Progresso do próprio membro sobre o plano publicado. `userId` vem sempre da sessão. */
export async function getMemberProgress(userId: string, today: string): Promise<MemberProgress | null> {
  const plan = await getCurrentPublishedPlan();
  if (!plan) return null;
  const rows = await db.readingProgress.findMany({ where: { userId, planId: plan.id } });
  const doneKeys = new Set(rows.map((r) => chapterKey(toDateOnly(r.date), r.bookId, r.chapter)));
  const calc = computeDays(plan.days, doneKeys);
  const completeDates = new Set(calc.filter((d) => d.complete).map((d) => d.date));
  const onTime = computeOnTimeDates(plan.days, rows);
  const days = plan.days.map((d, i) => ({
    ...calc[i],
    chapters: d.chapters.map((c) => ({
      bookId: c.bookId,
      chapter: c.chapter,
      reference: c.reference,
      read: doneKeys.has(chapterKey(d.date, c.bookId, c.chapter)),
    })),
  }));
  return {
    plan,
    days,
    doneKeys,
    stats: { chaptersRead: rows.length, daysComplete: completeDates.size, streak: computeStreak(onTime, today), bestStreak: computeBestStreak(onTime) },
  };
}

async function assertPlanChapter(date: string, bookId: number, chapter: number) {
  if (!isDateOnly(date)) throw badRequest("Data inválida.", "invalid_date");
  const plan = await getCurrentPublishedPlan();
  if (!plan) throw notFound("Plano publicado");
  const day = plan.days.find((d) => d.date === date);
  if (!day || !day.chapters.some((c) => c.bookId === bookId && c.chapter === chapter)) {
    // Dia não publicado ou capítulo fora do dia: o membro não marca o que não enxerga.
    throw notFound("Capítulo do plano");
  }
  return plan;
}

export interface DayState {
  date: string;
  total: number;
  done: number;
  complete: boolean;
  chapters: { bookId: number; chapter: number; read: boolean }[];
}

export async function getDayState(userId: string, planId: string, date: string): Promise<DayState> {
  const plan = await getCurrentPublishedPlan();
  const day = plan?.id === planId ? plan.days.find((d) => d.date === date) : undefined;
  if (!plan || !day) throw notFound("Dia do plano");
  const rows = await db.readingProgress.findMany({ where: { userId, planId, date: fromDateOnly(date) } });
  const keys = new Set(rows.map((r) => chapterKey(date, r.bookId, r.chapter)));
  const [calc] = computeDays([day], keys);
  return {
    ...calc,
    chapters: day.chapters.map((c) => ({ bookId: c.bookId, chapter: c.chapter, read: keys.has(chapterKey(date, c.bookId, c.chapter)) })),
  };
}

/** Marca um capítulo como lido. Idempotente: marcar duas vezes mantém um único registro. */
export async function markChapter(userId: string, date: string, bookId: number, chapter: number): Promise<DayState> {
  const plan = await assertPlanChapter(date, bookId, chapter);
  await db.readingProgress.upsert({
    where: { userId_planId_date_bookId_chapter: { userId, planId: plan.id, date: fromDateOnly(date), bookId, chapter } },
    create: { userId, planId: plan.id, date: fromDateOnly(date), bookId, chapter, readAt: campaignNow() },
    update: {},
  });
  return getDayState(userId, plan.id, date);
}

/** Desfaz a marcação. Idempotente; pode reabrir um dia que estava concluído. */
export async function unmarkChapter(userId: string, date: string, bookId: number, chapter: number): Promise<DayState> {
  const plan = await assertPlanChapter(date, bookId, chapter);
  await db.readingProgress.deleteMany({ where: { userId, planId: plan.id, date: fromDateOnly(date), bookId, chapter } });
  return getDayState(userId, plan.id, date);
}
