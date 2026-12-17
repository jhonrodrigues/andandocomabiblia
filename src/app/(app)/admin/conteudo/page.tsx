import type { Metadata } from "next";
import { AdminHead } from "@/components/admin/AdminHead";
import { ContentAdmin } from "@/components/admin/ContentAdmin";
import { PastorDayAdmin } from "@/components/admin/PastorDay";
import { ContentCalendar } from "@/components/admin/ContentCalendar";
import { campaignToday } from "@/lib/campaign";
import { isDateOnly } from "@/lib/dates";
import { db } from "@/lib/db";
import { requirePageCapability } from "@/modules/accounts/guards";
import { getAdminCalendar, getAdminEntries } from "@/modules/content/service";
import { getPastorDay, listPastors, listReviewQueue } from "@/modules/content/pastors";

export const metadata: Metadata = { title: "Conteúdo diário" };

export default async function AdminContent({ searchParams }: { searchParams: Promise<{ data?: string }> }) {
  const user = await requirePageCapability("plan:manage");
  const { data } = await searchParams;
  const date = data && isDateOnly(data) ? data : campaignToday();
  const [entries, calendar, editions, day, pastors, queue] = await Promise.all([getAdminEntries(date), getAdminCalendar(date.slice(0, 7)), db.bibleEdition.findMany({ where: { isActive: true }, orderBy: { code: "asc" }, select: { code: true } }), getPastorDay(date), listPastors(), listReviewQueue()]);
  return (
    <>
      <AdminHead user={user} section="conteudo" title="Conteúdo diário" detail="Planeje e publique o conteúdo da campanha por data." />
      <ContentCalendar days={calendar} selected={date} />
      <PastorDayAdmin key={`${date}:${day?.pastorId ?? ""}:${day?.status ?? ""}:${day?.submittedAt ?? ""}`} date={date} day={day} pastors={pastors} queue={queue} />
      <ContentAdmin date={date} entries={entries as never} editions={editions.map((e) => e.code)} />
    </>
  );
}
