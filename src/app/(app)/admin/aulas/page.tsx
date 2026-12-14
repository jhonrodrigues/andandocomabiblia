import Link from "next/link";
import type { Metadata } from "next";
import { AdminHead } from "@/components/admin/AdminHead";
import { LessonSchedule } from "@/components/admin/LessonSchedule";
import { addDays, fromDateOnly, longDate, todayInCampaignTz } from "@/lib/dates";
import { requirePageCapability } from "@/modules/accounts/guards";
import { can } from "@/modules/accounts/permissions";
import { listLessonsForPortal, listTeachers, type LessonRow } from "@/modules/ebd/lessons";
import { LESSON_STATUS_LABEL, SLOT_TIME } from "@/modules/ebd/labels";

export const metadata: Metadata = { title: "Aulas da EBD" };

function nextSunday(today: string) {
  const dow = fromDateOnly(today).getUTCDay();
  return addDays(today, dow === 0 ? 0 : 7 - dow);
}

function Rows({ rows, empty, showTeacher = true }: { rows: LessonRow[]; empty: string; showTeacher?: boolean }) {
  if (!rows.length) return <p className="empty">{empty}</p>;
  return (
    <ul className="admin-list">
      {rows.map((r) => (
        <li key={r.id}>
          <div>
            <b>{r.title}</b>
            <small>
              {longDate(r.date)} · {SLOT_TIME[r.slot]}
              {showTeacher ? ` · ${r.teacher ?? "Sem professor"}` : ""} · {LESSON_STATUS_LABEL[r.status]}
              {r.status === "DRAFT" && r.reviewNote ? " · ajustes pedidos" : ""}
            </small>
          </div>
          <Link className="btn secondary" href={`/aulas/${r.id}`} aria-label={`Abrir aula ${r.title}, ${longDate(r.date)}`}>
            Abrir
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default async function AdminLessons() {
  const user = await requirePageCapability("ebd:lessons");
  const [lists, teachers] = await Promise.all([listLessonsForPortal(user), can(user.roles, "ebd:schedule") ? listTeachers() : []]);
  const teach = can(user.roles, "ebd:teach");
  const review = can(user.roles, "ebd:manage");
  const schedule = can(user.roles, "ebd:schedule");
  return (
    <>
      <AdminHead user={user} section="lessons" title="Aulas da EBD" detail="Prepare, revise e publique o material de cada domingo." />
      {can(user.roles, "ebd:ratings") ? (
        <div className="actions">
          <Link className="btn secondary" href="/aulas/avaliacoes">
            Avaliações dos professores
          </Link>
        </div>
      ) : null}
      {teach ? (
        <section className="panel space" aria-labelledby="aulas-minhas">
          <h2 className="heading" id="aulas-minhas">Minhas aulas</h2>
          <Rows rows={lists.mine} empty="Nenhuma aula atribuída a você ainda." showTeacher={false} />
        </section>
      ) : null}
      {review ? (
        <section className="panel space" aria-labelledby="aulas-revisao">
          <h2 className="heading" id="aulas-revisao">Aguardando aprovação</h2>
          <Rows rows={lists.review} empty="Nenhuma aula esperando revisão nos seus horários." />
        </section>
      ) : null}
      {schedule || review ? (
        <div className="admin-grid space">
          {schedule ? (
            <section className="panel" aria-labelledby="aulas-agendar">
              <h2 className="heading" id="aulas-agendar">Agendar aula</h2>
              <LessonSchedule teachers={teachers} initial={{ date: nextSunday(todayInCampaignTz()), slot: "MORNING", teacherId: "", title: "" }} />
            </section>
          ) : null}
          <section className="panel" aria-labelledby="aulas-escala">
            <h2 className="heading" id="aulas-escala">Escala</h2>
            <Rows rows={lists.schedule} empty="Nenhuma aula agendada." />
          </section>
        </div>
      ) : null}
    </>
  );
}
