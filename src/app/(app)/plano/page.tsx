import type { Metadata } from "next";
import { PlanCalendar, type CalendarDay } from "@/components/plan/PlanCalendar";
import { PageHead, ProgressCard } from "@/components/ui/primitives";
import { campaignToday } from "@/lib/campaign";
import { dayOfMonth, longDate, monthTitle, weekdayShort } from "@/lib/dates";
import { requirePageUser } from "@/modules/accounts/guards";
import { formatDayTitle } from "@/modules/plans/format";
import { resolveReadingDay } from "@/modules/plans/service";
import { getMemberProgress } from "@/modules/reading/progress";

export const metadata: Metadata = { title: "Plano anual" };

export default async function PlanPage() {
  const user = await requirePageUser();
  const today = campaignToday();
  const progress = await getMemberProgress(user.id, today);

  const days: CalendarDay[] = (progress?.days ?? []).map((d) => {
    const plan = progress!.plan.days.find((p) => p.date === d.date)!;
    return {
      date: d.date,
      weekday: weekdayShort(d.date),
      dayOfMonth: dayOfMonth(d.date),
      month: monthTitle(d.date),
      label: longDate(d.date),
      complete: d.complete,
      chapters: formatDayTitle(plan.chapters),
    };
  });
  const resolved = progress ? resolveReadingDay(progress.plan.days, today) : null;

  return (
    <>
      <PageHead title="Plano anual" detail="Acompanhe o calendário de leitura de 2027." back={null} />
      <ProgressCard days={progress?.stats.daysComplete ?? 0} total={progress?.plan.durationDays ?? 365} />
      {days.length > 0 ? (
        <PlanCalendar days={days} initial={resolved?.day.date ?? days[0].date} />
      ) : (
        <p className="empty space">O calendário de leitura será publicado em breve pela equipe.</p>
      )}
    </>
  );
}
