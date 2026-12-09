import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { AdminHead } from "@/components/admin/AdminHead";
import { Icon } from "@/components/ui/Icon";
import { campaignToday } from "@/lib/campaign";
import { longDate } from "@/lib/dates";
import { HttpError } from "@/lib/http";
import { requirePageCapability } from "@/modules/accounts/guards";
import { AttendanceHistory } from "@/components/ui/AttendanceHistory";
import { getMemberDetail } from "@/modules/admin/members";

export const metadata: Metadata = { title: "Membro" };

export default async function AdminMemberDetail({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePageCapability("progress:read");
  const { id } = await params;
  const member = await getMemberDetail(id, campaignToday(), user.id).catch((e) => {
    if (e instanceof HttpError && e.status === 404) return null;
    throw e;
  });
  if (!member) notFound();
  return (
    <>
      <AdminHead user={user} section="membros" title={member.name} detail="Histórico individual de leitura e EBD." />
      <div className="stats">
        {[
          ["Capítulos lidos", member.stats.chapters],
          ["Dias concluídos", member.stats.days],
          ["Presenças", member.stats.presences],
        ].map(([label, value]) => (
          <div className="stat" key={label}>
            <strong>{value}</strong>
            <p>{label}</p>
          </div>
        ))}
      </div>
      <section className="panel space">
        <h2 className="heading">Leitura por dia</h2>
        {member.days.length ? (
          <ul className="admin-list">
            {member.days.map((d) => (
              <li key={d.date}>
                <span>
                  <b>{longDate(d.date)}</b>
                  <small>{d.title}</small>
                </span>
                <span className="badge">
                  {d.done} / {d.total}
                  {d.complete ? " · concluído" : ""}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="empty">Nenhum dia publicado ainda.</p>
        )}
      </section>
      <section className="panel space">
        <h2 className="heading">Presenças na EBD</h2>
        <AttendanceHistory rows={member.attendances} />
      </section>
      <div className="actions">
        <Link href="/admin/membros" className="btn secondary">
          <Icon name="back" />
          Voltar aos membros
        </Link>
      </div>
    </>
  );
}
