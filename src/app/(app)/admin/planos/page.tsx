import type { Metadata } from "next";
import { AdminHead } from "@/components/admin/AdminHead";
import { CalendarImport } from "@/components/admin/CalendarImport";
import { PlanEditor } from "@/components/admin/PlanEditor";
import { campaignToday } from "@/lib/campaign";
import { longDate } from "@/lib/dates";
import { requirePageCapability } from "@/modules/accounts/guards";
import { formatChapterRef } from "@/modules/bible/canon";
import { getAdminPlanDetail, listAdminPlans } from "@/modules/plans/service";

export const metadata: Metadata = { title: "Planos de leitura" };

export default async function AdminPlans({ searchParams }: { searchParams: Promise<{ plano?: string }> }) {
  const user = await requirePageCapability("plan:manage");
  const { plano } = await searchParams;
  const plans = await listAdminPlans();
  const chosen = plans.find((p) => p.id === plano) ?? plans.find((p) => p.isCurrent) ?? plans[0];
  const detail = chosen ? await getAdminPlanDetail(chosen.id) : null;

  return (
    <>
      <AdminHead
        user={user}
        section="planos"
        title="Planos de leitura"
        detail="Edite os capítulos por data e publique o plano para os membros."
      />
      {chosen && detail ? (
        <>
        <PlanEditor
          key={`${chosen.id}:${detail.days.map((d) => d.date + d.chapters.length).join(",")}`}
          plans={plans.map((p) => ({ id: p.id, title: p.title, status: p.status, startDate: p.startDate, durationDays: p.durationDays, hasDraft: p.hasDraft }))}
          plan={{ id: chosen.id, title: chosen.title, status: chosen.status, startDate: chosen.startDate, durationDays: chosen.durationDays, hasDraft: chosen.hasDraft }}
          days={detail.days.map((d) => ({
            date: d.date,
            label: longDate(d.date),
            lines: d.chapters.map((c) => formatChapterRef(c.bookId, c.chapter)),
          }))}
          initialDate={detail.days.find((d) => d.date === campaignToday())?.date ?? detail.days[0]?.date ?? chosen.startDate}
        />
        <CalendarImport planId={chosen.id} />
        </>
      ) : (
        <p className="empty">Nenhum plano cadastrado. Rode `npm run provision` (ou o seed local) para criar o plano da campanha.</p>
      )}
    </>
  );
}
