import type { Metadata } from "next";
import { AdminHead } from "@/components/admin/AdminHead";
import { ContentAdmin } from "@/components/admin/ContentAdmin";
import { campaignToday } from "@/lib/campaign";
import { isDateOnly } from "@/lib/dates";
import { db } from "@/lib/db";
import { requirePageCapability } from "@/modules/accounts/guards";
import { getAdminEntries } from "@/modules/content/service";

export const metadata: Metadata = { title: "Conteúdo diário" };

export default async function AdminContent({ searchParams }: { searchParams: Promise<{ data?: string }> }) {
  const user = await requirePageCapability("plan:manage");
  const { data } = await searchParams;
  const date = data && isDateOnly(data) ? data : campaignToday();
  const [entries, editions] = await Promise.all([getAdminEntries(date), db.bibleEdition.findMany({ where: { isActive: true }, orderBy: { code: "asc" }, select: { code: true } })]);
  return (
    <>
      <AdminHead user={user} section="conteudo" title="Conteúdo diário" detail="Publique o conteúdo de cada data. Rascunhos ficam disponíveis para a equipe." />
      <ContentAdmin date={date} entries={entries as never} editions={editions.map((e) => e.code)} />
    </>
  );
}
