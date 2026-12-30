import Link from "next/link";
import { LinkButton, ProgressCard, RoundLink, Tile } from "@/components/ui/primitives";
import { AppPrompt } from "@/components/ui/AppPrompt";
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
  const [progress, mine, meeting, verse, video, devotional, prayer, position] = await Promise.all([getMemberProgress(user.id, today), listMyAttendances(user.id), nextMeeting(today), getPublished(today, "VERSE"), getPublished(today, "VIDEO"), getPublished(today, "DEVOTIONAL"), getPublished(today, "PRAYER"), getPosition(user.id)]);
  const hasVideo = !!(video?.videoId || video?.localVideoId);
  const presenceDone = !!meeting && mine.some((a) => a.date === meeting.date);
  const resolved = progress ? resolveReadingDay(progress.plan.days, today) : null;
  const day = resolved ? progress!.days.find((d) => d.date === resolved.day.date)! : null;
  const pending = day ? firstUnreadChapter(day.chapters) : null;
  const total = progress?.plan.durationDays ?? 365;

  return (
    <>
      <AppPrompt />
      <section className="welcome">
        <h1>
          {greeting()}, {user.name}!
        </h1>
        <p>Que a Palavra de Deus guie os seus passos hoje.</p>
      </section>
      {verse || hasVideo || devotional || prayer ? (
        <Link href="/devocional/hoje" className={`daily-home${verse ? " verse-mini" : ""}`} style={verse?.image ? { backgroundImage: `linear-gradient(90deg,#112532ed,#112532b8), url('${verse.image}')` } : undefined}>
          <span className="daily-home-label">{verse ? "Versículo do dia" : "Devocional de hoje"}</span>
          {verse ? <><span className="daily-home-verse">“{verse.body}”</span><span className="daily-home-reference">{verse.title}{verse.edition ? ` (${verse.edition})` : ""}</span></> : <span className="daily-home-verse">{hasVideo ? video?.title : (devotional ?? prayer)?.title}</span>}
          <span className="daily-home-action">Abrir devocional <span aria-hidden="true">→</span></span>
        </Link>
      ) : null}
      <Link href="/devocional/anteriores" className="daily-past">Devocionais anteriores <span aria-hidden="true">→</span></Link>
      <section className="hero home-reading">
        <span className="label">{resolved && !resolved.isToday ? "Próxima leitura do plano" : "Plano · leitura de hoje"}</span>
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
            <Tile href={position ? readerHref({ bookId: position.bookId, chapter: position.chapter, edition: position.editionCode, mode: "livre" }) : "/biblia/explorar"} title={position ? "Continuar na Bíblia" : "Explorar a Bíblia"} detail={position ? `Você parou em ${position.reference}` : "Escolha um livro e capítulo"} icon="book" />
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
        </aside>
      </div>
    </>
  );
}
