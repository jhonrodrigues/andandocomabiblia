import Link from "next/link";
import type { Metadata } from "next";
import { AdminHead } from "@/components/admin/AdminHead";
import { EbdAdmin } from "@/components/admin/EbdAdmin";
import { EbdCheckinSettings } from "@/components/admin/EbdCheckinSettings";
import { can } from "@/modules/accounts/permissions";
import { ebdCheckinStatus } from "@/modules/ebd/checkin-settings";
import { campaignToday } from "@/lib/campaign";
import { addDays, fromDateOnly } from "@/lib/dates";
import { longDate } from "@/lib/dates";
import { db } from "@/lib/db";
import { requirePageCapability } from "@/modules/accounts/guards";
import { listMeetingsForAdmin, operableSlots, SLOT_LABEL } from "@/modules/ebd/service";

export const metadata: Metadata = { title: "Encontros da EBD" };

function nextSunday(today: string) {
  const dow = fromDateOnly(today).getUTCDay();
  return addDays(today, dow === 0 ? 0 : 7 - dow);
}

export default async function AdminEbd() {
  const user = await requirePageCapability("ebd:read");
  const sunday = nextSunday(campaignToday());
  const [rows, slots, checkin, meeting] = await Promise.all([
    listMeetingsForAdmin(user),
    operableSlots(user),
    ebdCheckinStatus(),
    db.ebdMeeting.findUnique({ where: { date: fromDateOnly(sunday) }, select: { title: true } }),
  ]);
  return (
    <>
      <AdminHead user={user} section="ebd" title="Encontros da EBD" detail="Gere um QR para a data e o horário do encontro." />
      <EbdCheckinSettings initial={checkin} canManage={can(user.roles, "users:manage")} />
      <EbdAdmin
        defaultDate={sunday}
        defaultTitle={meeting?.title ?? "Estudo da semana"}
        slots={slots.map((s) => ({ value: s, label: SLOT_LABEL[s] }))}
        canOperate={slots.length > 0}
        rows={rows.map((r) => ({ id: r.id, title: r.title, dateLabel: longDate(r.date), slotLabel: SLOT_LABEL[r.slot], state: r.state, attendances: r.attendances }))}
      />
      <div className="actions space">
        <Link href="/ebd/relatorio" className="btn secondary">
          Relatório de presenças
        </Link>
      </div>
    </>
  );
}
