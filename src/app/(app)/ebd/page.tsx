import Link from "next/link";
import type { Metadata } from "next";
import { AttendanceHistory } from "@/components/ui/AttendanceHistory";
import { Icon } from "@/components/ui/Icon";
import { LinkButton, PageHead } from "@/components/ui/primitives";
import { campaignToday } from "@/lib/campaign";
import { longDate } from "@/lib/dates";
import { requirePageUser } from "@/modules/accounts/guards";
import { listMyAttendances, nextMeeting } from "@/modules/ebd/service";
import { lessonsForMeeting } from "@/modules/ebd/lessons";
import { SLOT_TIME } from "@/modules/ebd/labels";
import { ebdCheckinStatus } from "@/modules/ebd/checkin-settings";

export const metadata: Metadata = { title: "Escola Bíblica Dominical" };

export default async function EbdPage() {
  const user = await requirePageUser();
  const [mine, meeting, checkin] = await Promise.all([listMyAttendances(user.id), nextMeeting(campaignToday()), ebdCheckinStatus()]);
  const done = meeting ? mine.some((a) => a.date === meeting.date) : false;
  const lessons = meeting ? await lessonsForMeeting(meeting.id) : [];
  return (
    <>
      <PageHead title="Escola Bíblica Dominical" detail="Estude com a igreja as leituras da semana." back={null} />
      <section className="panel dark">
        <span className="label">{meeting ? `Domingo · ${longDate(meeting.date)}` : "Aos domingos"}</span>
        <h2 className="space">{meeting?.title ?? "Estudo da semana"}</h2>
        <p className="space">
          <Icon name="pin" /> Lagoinha Alphaville
        </p>
        <p>
          <Icon name="clock" /> 9h–9h50 · 17h–17h50
        </p>
        <div className="actions">
          {done || checkin.enabled ? <LinkButton href={done ? "/ebd/confirmado" : "/ebd/checkin"} icon="check">
            {done ? "Ver confirmação" : "Fazer check-in"}
          </LinkButton> : <p>{checkin.message}</p>}
        </div>
      </section>
      <section className="panel space">
        <h2 className="heading">Aula da semana</h2>
        {lessons.length ? (
          <div className="stack">
            {lessons.map((l) =>
              l.published ? (
                <Link key={l.id} className="row" href={`/ebd/aula/${l.id}`}>
                  <span className="box-icon">
                    <Icon name="book" />
                  </span>
                  <span>
                    <strong>{l.title}</strong>
                    <small>
                      {SLOT_TIME[l.slot]}
                      {l.teacher ? ` · ${l.teacher}` : ""}
                      {l.baseText ? ` · ${l.baseText}` : ""}
                    </small>
                  </span>
                  <span className="badge">Ver aula</span>
                </Link>
              ) : (
                <div key={l.id} className="row">
                  <span className="box-icon">
                    <Icon name="clock" />
                  </span>
                  <span>
                    <strong>{l.title}</strong>
                    <small>
                      {SLOT_TIME[l.slot]}
                      {l.teacher ? ` · ${l.teacher}` : ""} · Material em preparação
                    </small>
                  </span>
                </div>
              ),
            )}
          </div>
        ) : (
          <p className="empty">O material da próxima aula aparece aqui quando o professor publicar.</p>
        )}
        <div className="actions">
          <LinkButton href="/ebd/aulas" kind="secondary" icon="book">
            Aulas anteriores
          </LinkButton>
          <LinkButton href="/ebd/caderno" kind="secondary" icon="save">
            Meu caderno
          </LinkButton>
        </div>
      </section>
      <section className="panel space">
        <h2 className="heading">Minhas presenças</h2>
        <AttendanceHistory rows={mine.slice(0, 3)} />
        <div className="actions">
          <LinkButton href="/ebd/historico" kind="secondary" icon="cal">
            Ver histórico
          </LinkButton>
        </div>
      </section>
    </>
  );
}
