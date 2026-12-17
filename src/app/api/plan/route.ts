import { campaignToday } from "@/lib/campaign";
import { json, route } from "@/lib/http";
import { requireApiUser } from "@/modules/accounts/guards";
import { formatDayTitle } from "@/modules/plans/format";
import { resolveReadingDay } from "@/modules/plans/service";
import { getMemberProgress } from "@/modules/reading/progress";

/** Plano publicado com o progresso do membro: alimenta o início e o calendário do app nativo. */
export const GET = route(async () => {
  const user = await requireApiUser();
  const today = campaignToday();
  const progress = await getMemberProgress(user.id, today);
  const resolved = progress ? resolveReadingDay(progress.plan.days, today) : null;
  return json({
    user: { name: user.name },
    today,
    startDate: progress?.plan.startDate ?? null,
    durationDays: progress?.plan.durationDays ?? 365,
    stats: progress?.stats ?? { chaptersRead: 0, daysComplete: 0, streak: 0, bestStreak: 0 },
    current: resolved ? { date: resolved.day.date, isToday: resolved.isToday } : null,
    days: (progress?.days ?? []).map((d) => ({ date: d.date, total: d.total, done: d.done, complete: d.complete, title: formatDayTitle(d.chapters), chapters: d.chapters })),
  });
});
