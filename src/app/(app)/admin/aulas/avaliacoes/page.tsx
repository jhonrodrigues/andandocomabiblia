import type { Metadata } from "next";
import { AdminHead } from "@/components/admin/AdminHead";
import { longDate } from "@/lib/dates";
import { requirePageCapability } from "@/modules/accounts/guards";
import { SLOT_TIME } from "@/modules/ebd/labels";
import { ratingsReport } from "@/modules/ebd/ratings";

export const metadata: Metadata = { title: "Avaliações dos professores" };

export default async function TeacherRatings() {
  const user = await requirePageCapability("ebd:ratings");
  const { teachers, lessons, ratings } = await ratingsReport(user);
  return (
    <>
      <AdminHead user={user} section="lessons" title="Avaliações dos professores" detail="Notas e comentários dos alunos. Os professores não veem esta página." />
      <section className="panel">
        <h2 className="heading">Por professor</h2>
        {teachers.length ? (
          <ul className="admin-list">
            {teachers.map((t) => (
              <li key={t.teacher}>
                <div>
                  <b>{t.teacher}</b>
                  <small>
                    {t.ratings} {t.ratings === 1 ? "avaliação" : "avaliações"} em {t.lessons} {t.lessons === 1 ? "aula" : "aulas"}
                  </small>
                </div>
                <strong aria-label={`Média ${t.average} de 5`}>{t.average.toLocaleString("pt-BR")} / 5</strong>
              </li>
            ))}
          </ul>
        ) : (
          <p className="empty">As avaliações aparecem aqui depois que os alunos avaliarem as aulas.</p>
        )}
      </section>
      {lessons.length ? (
        <section className="panel space">
          <h2 className="heading">Evolução por aula</h2>
          <ul className="admin-list">
            {lessons.map((l) => (
              <li key={l.id}>
                <div>
                  <b>{l.title}</b>
                  <small>
                    {longDate(l.date)} · {SLOT_TIME[l.slot]} · {l.teacher} · {l.count} {l.count === 1 ? "avaliação" : "avaliações"}
                  </small>
                </div>
                <strong aria-label={`Média ${l.average} de 5`}>{l.average.toLocaleString("pt-BR")} / 5</strong>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {ratings.length ? (
        <section className="panel space">
          <h2 className="heading">Avaliações recentes</h2>
          <ul className="admin-list">
            {ratings.map((r) => (
              <li key={r.id}>
                <div>
                  <b>
                    {r.score}/5 · {r.student}
                  </b>
                  <small>
                    {r.lesson} · {r.teacher} · {longDate(r.date)} · {SLOT_TIME[r.slot]}
                  </small>
                  {r.comment ? <p style={{ whiteSpace: "pre-line" }}>{r.comment}</p> : null}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}
