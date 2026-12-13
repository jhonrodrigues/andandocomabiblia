import type { Metadata } from "next";
import { AttendanceHistory } from "@/components/ui/AttendanceHistory";
import { Icon } from "@/components/ui/Icon";
import { LinkButton, PageHead } from "@/components/ui/primitives";
import { campaignToday } from "@/lib/campaign";
import { longDate } from "@/lib/dates";
import { requirePageUser } from "@/modules/accounts/guards";
import { listMyAttendances, nextMeeting } from "@/modules/ebd/service";
import { ebdCheckinStatus } from "@/modules/ebd/checkin-settings";

export const metadata: Metadata = { title: "Escola Bíblica Dominical" };

export default async function EbdPage() {
  const user = await requirePageUser();
  const [mine, meeting, checkin] = await Promise.all([listMyAttendances(user.id), nextMeeting(campaignToday()), ebdCheckinStatus()]);
  const done = meeting ? mine.some((a) => a.date === meeting.date) : false;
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
