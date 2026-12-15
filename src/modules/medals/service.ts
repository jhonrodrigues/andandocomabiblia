import "server-only";
import { db } from "@/lib/db";
import { campaignNow, campaignToday } from "@/lib/campaign";
import { fromDateOnly, toDateOnly } from "@/lib/dates";
import { badRequest } from "@/lib/http";
import { getPublished } from "@/modules/content/service";
import { deliver, pushConfigured, realSender } from "@/modules/push/service";
import { getMemberProgress } from "@/modules/reading/progress";
import { countPreparedLessons, earnedMedals, type Counts } from "./catalog";

export async function getCounts(userId: string): Promise<Counts> {
  const [progress, attendances, devotional, study, challenge] = await Promise.all([
    getMemberProgress(userId, campaignToday()),
    db.ebdAttendance.findMany({ where: { userId }, select: { meeting: { select: { date: true } } } }),
    db.devotionalCompletion.count({ where: { userId } }),
    db.ebdLessonNote.count({ where: { userId } }),
    db.ebdChallengeDone.count({ where: { userId } }),
  ]);
  const prepared = progress ? countPreparedLessons(attendances.map((a) => toDateOnly(a.meeting.date)), progress.days) : 0;
  return { streak: progress?.stats.bestStreak ?? 0, days: progress?.stats.daysComplete ?? 0, ebd: attendances.length, devotional, study, prepared, challenge };
}

/** Grava as medalhas novas e devolve só elas. Idempotente. */
export async function syncMedals(userId: string) {
  const counts = await getCounts(userId);
  const earned = earnedMedals(counts);
  const created = earned.length
    ? await db.userMedal.createManyAndReturn({ data: earned.map(({ key }) => ({ userId, key })), skipDuplicates: true, select: { key: true } })
    : [];
  const fresh = new Set(created.map((m) => m.key));
  return { counts, fresh: earned.filter((m) => fresh.has(m.key)) };
}

async function notify(userId: string, names: string[]) {
  if (!pushConfigured()) return;
  const subs = await db.pushSubscription.findMany({ where: { userId, expiredAt: null, user: { pushPreference: { enabled: true } } } });
  const title = names.length > 1 ? "Novas medalhas! 🏅" : "Nova medalha! 🏅";
  await deliver(subs, JSON.stringify({ title, body: names.join(", "), url: "/conquistas" }), realSender);
}

/** Após marcar leitura, check-in ou devocional. Uma falha aqui nunca desfaz a ação da pessoa. */
export async function awardMedals(userId: string) {
  try {
    const { fresh } = await syncMedals(userId);
    if (fresh.length) void notify(userId, fresh.map((m) => m.name)).catch(() => console.error("[medals] falha ao avisar"));
  } catch {
    console.error("[medals] falha ao registrar medalhas");
  }
}

/** Conclui o devocional de hoje; só vale se houver conteúdo publicado. Idempotente. */
export async function completeDevotional(userId: string) {
  const today = campaignToday();
  const published = await Promise.all((["VERSE", "VIDEO", "DEVOTIONAL", "PRAYER"] as const).map((kind) => getPublished(today, kind)));
  if (!published.some(Boolean)) throw badRequest("Não há devocional publicado hoje.", "no_devotional");
  const date = fromDateOnly(today);
  // Não usar upsert: em toques simultâneos ele pode falhar na chave única.
  await db.devotionalCompletion.createMany({ data: [{ userId, date, completedAt: campaignNow() }], skipDuplicates: true });
  await awardMedals(userId);
}
