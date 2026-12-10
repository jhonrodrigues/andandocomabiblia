import Link from "next/link";
import { LinkButton, ProgressCard, RoundLink, Tile } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/Icon";
import { campaignToday } from "@/lib/campaign";
import { greeting } from "@/lib/greeting";
import { requirePageUser } from "@/modules/accounts/guards";
import { formatDayTitle } from "@/modules/plans/format";
import { resolveReadingDay } from "@/modules/plans/service";
import { getMemberProgress } from "@/modules/reading/progress";
import { listMyAttendances, nextMeeting } from "@/modules/ebd/service";
import { getPublished } from "@/modules/content/service";
import { firstUnreadChapter } from "@/modules/reading/flow";
import { readerHref } from "@/modules/reading/links";
import { getPosition } from "@/modules/reading/personal";

export default async function HomePage() {
  const user = await requirePageUser();
  const today = campaignToday();
  const [progress, mine, meeting, verse, position] = await Promise.all([getMemberProgress(user.id, today), listMyAttendances(user.id), nextMeeting(today), getPublished(today, "VERSE"), getPosition(user.id)]);
  const presenceDone = !!meeting && mine.some((a) => a.date === meeting.date);
  const resolved = progress ? resolveReadingDay(progress.plan.days, today) : null;
  const day = resolved ? progress!.days.find((d) => d.date === resolved.day.date)! : null;
  const pending = day ? firstUnreadChapter(day.chapters) : null;
  const total = progress?.plan.durationDays ?? 365;

  return (
    <>
      <section className="welcome">
        <h1>
          {greeting()}, {user.name}!
        </h1>
        <p>Que a Palavra de Deus guie os seus passos hoje.</p>
      </section>
      <section className="hero">
        <span className="label">{resolved && !resolved.isToday ? "Próxima leitura" : "Leitura de hoje"}</span>
        <h2>{resolved ? formatDayTitle(resolved.day.chapters) : "Leitura ainda indisponível"}</h2>
        <p>
          {day
            ? `${day.done} de ${day.total} capítulos marcados como lidos`
            : "A equipe ainda não publicou as leituras. Volte em breve."}
        </p>
        {resolved ? (
          <LinkButton href={pending ? readerHref({ bookId: pending.bookId, chapter: pending.chapter, date: resolved.day.date }) : `/leitura/${resolved.day.date}`} icon="book">
            {day?.complete ? "Rever leitura" : "Ler agora"}
          </LinkButton>
        ) : (
          <LinkButton href="/biblia" icon="book">
            Abrir a Bíblia
          </LinkButton>
        )}
      </section>
      <div className="home-grid">
        <div className="stack">
          <ProgressCard days={progress?.stats.daysComplete ?? 0} total={total} />
          <div className="grid">
            <Tile href="/video" title="Vídeo do dia" detail="Uma mensagem para hoje" icon="play" />
            <Tile href="/devocional" title="Devocional" detail="Reflexão diária" icon="leaf" />
            <Tile href={position ? readerHref({ bookId: position.bookId, chapter: position.chapter, edition: position.editionCode, date: position.planDate, mode: position.planDate ? undefined : "livre" }) : "/biblia/explorar"} title={position ? "Continuar leitura" : "Explorar a Bíblia"} detail={position ? "Retome de onde parou" : "Escolha um livro e capítulo"} icon="book" />
            <Tile href="/comunidade" title="Comunidade" detail="Caminhe com a igreja" icon="people" />
          </div>
          <Tile
            href="/jornada"
            title="Sequência de leitura"
            detail={`${progress?.stats.streak ?? 0} dias seguidos`}
            icon="flame"
            variant="row"
          />
        </div>
        <aside>
          <section className="panel dark presence">
            <div>
              <span className="label">Escola Bíblica Dominical</span>
              <h2>{presenceDone ? "Presença confirmada" : "EBD neste domingo"}</h2>
              <p className="subtle">9h–9h50 ou 17h–17h50</p>
            </div>
            <RoundLink href="/ebd" label="Abrir EBD" icon="arrow" />
          </section>
          <section className="panel verse-mini space">
            <span className="label">Versículo do dia</span>
            <h2>{verse ? (verse.edition ? `${verse.title} (${verse.edition})` : verse.title) : "Em breve"}</h2>
            <p>{verse ? `“${verse.body}”` : "A equipe vai publicar aqui o versículo de cada dia."}</p>
            <Link href="/versiculo" className="btn secondary">
              <Icon name="share" />
              Criar imagem
            </Link>
          </section>
        </aside>
      </div>
    </>
  );
}
