import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { DayChecklist } from "@/components/plan/DayChecklist";
import { campaignToday } from "@/lib/campaign";
import { isDateOnly, longDate } from "@/lib/dates";
import { requirePageUser } from "@/modules/accounts/guards";
import { getMemberProgress } from "@/modules/reading/progress";

export const metadata: Metadata = { title: "Capítulos do dia" };

export default async function DayPage({ params }: { params: Promise<{ date: string }> }) {
  const { date } = await params;
  const user = await requirePageUser(`/leitura/${date}`);
  if (!isDateOnly(date)) notFound();
  const today = campaignToday();
  const progress = await getMemberProgress(user.id, today);
  const day = progress?.days.find((d) => d.date === date);
  if (!progress || !day) notFound(); // dia não publicado: o membro não o enxerga
  return (
    <DayChecklist
      date={date}
      dateLabel={longDate(date)}
      isToday={date === today}
      chapters={day.chapters}
    />
  );
}
