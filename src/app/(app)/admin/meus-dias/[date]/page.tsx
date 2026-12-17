import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminHead } from "@/components/admin/AdminHead";
import { ContentAdmin } from "@/components/admin/ContentAdmin";
import { PastorDayStatus } from "@/components/admin/PastorDay";
import { db } from "@/lib/db";
import { isDateOnly, longDateWithWeekday } from "@/lib/dates";
import { requirePageCapability } from "@/modules/accounts/guards";
import { getPastorDay } from "@/modules/content/pastors";
import { getAdminEntries } from "@/modules/content/service";

export const metadata: Metadata = { title: "Conteúdo do dia" };

export default async function MyDay({ params }: { params: Promise<{ date: string }> }) {
  const user = await requirePageCapability("content:write");
  const { date } = await params;
  const day = isDateOnly(date) ? await getPastorDay(date) : null;
  if (!day || day.pastorId !== user.id) notFound();
  const [entries, editions] = await Promise.all([getAdminEntries(date), db.bibleEdition.findMany({ where: { isActive: true }, orderBy: { code: "asc" }, select: { code: true } })]);
  return (
    <>
      <AdminHead user={user} section="pastor-days" title={longDateWithWeekday(date)} detail="Devocional, vídeo, versículo e oração deste dia.">
        <Link className="btn secondary" href="/meus-dias">Meus dias</Link>
      </AdminHead>
      <PastorDayStatus day={day} />
      <ContentAdmin date={date} entries={entries as never} editions={editions.map((e) => e.code)} pastor={{ locked: day.status !== "DRAFT" }} />
    </>
  );
}
