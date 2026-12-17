import type { Metadata } from "next";
import { AdminHead } from "@/components/admin/AdminHead";
import { ContentRemove } from "@/components/admin/ContentRemove";
import { PastorDayAdmin } from "@/components/admin/PastorDay";
import { ContentCalendar } from "@/components/admin/ContentCalendar";
import { campaignToday } from "@/lib/campaign";
import { isDateOnly } from "@/lib/dates";
import { requirePageCapability } from "@/modules/accounts/guards";
import { getAdminCalendar, getAdminEntries } from "@/modules/content/service";
import { getPastorDay, listPastors, listReviewQueue } from "@/modules/content/pastors";

export const metadata: Metadata = { title: "Conteúdo diário" };

export default async function AdminContent({ searchParams }: { searchParams: Promise<{ data?: string }> }) {
  const user = await requirePageCapability("plan:manage");
  const { data } = await searchParams;
  const date = data && isDateOnly(data) ? data : campaignToday();
  const [entries, calendar, day, pastors, queue] = await Promise.all([getAdminEntries(date), getAdminCalendar(date.slice(0, 7)), getPastorDay(date), listPastors(), listReviewQueue()]);
  return (
    <>
      <AdminHead user={user} section="conteudo" title="Conteúdo diário" detail="Escolha uma data, prepare o dia e publique. O membro só vê quando a data chega." />
      <ContentCalendar days={calendar} selected={date} />
      <PastorDayAdmin key={`${date}:${day?.pastorId ?? ""}:${day?.status ?? ""}:${day?.submittedAt ?? ""}`} date={date} day={day} pastors={pastors} queue={queue} />
      <ContentRemove date={date} entries={entries} />
    </>
  );
}
