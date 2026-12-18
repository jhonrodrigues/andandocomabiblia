import type { Metadata } from "next";
import { PlanCalendar, type CalendarDay } from "@/components/plan/PlanCalendar";
import { PageHead, ProgressCard, Tile } from "@/components/ui/primitives";
import { campaignToday } from "@/lib/campaign";
import { longDate } from "@/lib/dates";
import { requirePageUser } from "@/modules/accounts/guards";
import { resolveReadingDay } from "@/modules/plans/service";
import { getMemberProgress } from "@/modules/reading/progress";

export const metadata: Metadata = { title: "Plano anual" };

export default async function PlanPage() {
  const user = await requirePageUser();
  const today = campaignToday();
  const progress = await getMemberProgress(user.id, today);

  const days: CalendarDay[] = (progress?.days ?? []).map((d) => {
    return {
      date: d.date,
      complete: d.complete,
      done: d.done,
      total: d.total,
      chapters: d.chapters,
    };
  });
  const resolved = progress ? resolveReadingDay(progress.plan.days, today) : null;
  const day = resolved ? days.find((d) => d.date === resolved.day.date) : null;

  return (
    <>
      <PageHead title="Plano anual" detail="Acompanhe o calendário de leitura de 2027." back={null} />
      {day ? (
        <div className="stack" style={{ marginBottom: 11 }}>
          <Tile href={`/leitura/${day.date}`} title={resolved?.isToday ? "Leitura de hoje" : day.date < today ? "Última leitura publicada" : "Próxima leitura"} detail={`${longDate(day.date)} · ${day.done} de ${day.total} capítulos lidos`} icon="book" variant="row" />
        </div>
      ) : null}
      <ProgressCard days={progress?.stats.daysComplete ?? 0} total={progress?.plan.durationDays ?? 365} />
      {days.length > 0 ? (
        <PlanCalendar days={days} initial={resolved?.day.date ?? days[0].date} startDate={progress!.plan.startDate} durationDays={progress!.plan.durationDays} />
      ) : (
        <p className="empty space">O calendário de leitura será publicado em breve pela equipe.</p>
      )}
    </>
  );
}
