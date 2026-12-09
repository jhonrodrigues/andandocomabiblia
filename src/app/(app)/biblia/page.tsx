import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { Icon } from "@/components/ui/Icon";
import { LinkButton, RoundLink, Tile } from "@/components/ui/primitives";
import { campaignToday } from "@/lib/campaign";
import { diffDays } from "@/lib/dates";
import { requirePageUser } from "@/modules/accounts/guards";
import { formatDayTitle } from "@/modules/plans/format";
import { resolveReadingDay } from "@/modules/plans/service";
import { getPosition } from "@/modules/reading/personal";
import { getMemberProgress } from "@/modules/reading/progress";
import { readerHref } from "@/modules/reading/links";
import { formatChapterRef, getBookByOsis } from "@/modules/bible/canon";

export const metadata: Metadata = { title: "Bíblia" };

export default async function BiblePage() {
  const user = await requirePageUser();
  const today = campaignToday();
  const [progress, position] = await Promise.all([getMemberProgress(user.id, today), getPosition(user.id)]);
  const resolved = progress ? resolveReadingDay(progress.plan.days, today) : null;
  const dayInfo = resolved ? progress!.days.find((d) => d.date === resolved.day.date)! : null;

  let resume: string;
  if (position) {
    resume = readerHref({ bookId: position.bookId, chapter: position.chapter, edition: position.editionCode, date: position.planDate });
  } else if (dayInfo) {
    const next = dayInfo.chapters.find((c) => !c.read) ?? dayInfo.chapters[0];
    resume = readerHref({ bookId: next.bookId, chapter: next.chapter, date: dayInfo.date });
  } else {
    resume = readerHref({ bookId: 1, chapter: 1 });
  }

  const dayNo = progress ? diffDays(progress.plan.startDate, today) + 1 : null;
  const planDetail = !progress
    ? "Plano ainda não publicado"
    : dayNo! < 1
      ? "Começa em 1 de janeiro de 2027"
      : `Dia ${Math.min(dayNo!, progress.plan.durationDays)} de ${progress.plan.durationDays}`;

  const shortcuts = [
    { label: "Salmos", href: readerHref({ bookId: getBookByOsis("Ps")!.id, chapter: 1 }) },
    { label: "Evangelhos", href: readerHref({ bookId: getBookByOsis("Matt")!.id, chapter: 1 }) },
    { label: "Gênesis", href: readerHref({ bookId: getBookByOsis("Gen")!.id, chapter: 1 }) },
  ];

  return (
    <>
      <div className="cover">
        <RoundLink href="/" label="Voltar ao início" icon="back" />
        <Image className="logo-light" src="/assets/Marca_Sobre_Fundo_Escuro.png" alt="Andando com a Bíblia" width={484} height={154} unoptimized />
      </div>
      <section className="sheet">
        <span className="handle" aria-hidden="true" />
        <h1>Onde continuar?</h1>
        <p className="subtle">Retome sua jornada na Palavra.</p>
        <div className="stack">
          <Link href={resolved ? `/leitura/${resolved.day.date}` : "/plano"} className="row">
            <span className="box-icon">
              <Icon name="book" />
            </span>
            <span>
              <strong>{resolved && !resolved.isToday ? "Próxima leitura" : "Leitura de hoje"}</strong>
              <small>{resolved ? formatDayTitle(resolved.day.chapters) : "Leitura ainda indisponível"}</small>
            </span>
            <Icon name="next" className="chev" />
          </Link>
          <Tile href="/plano" title="Plano anual" detail={planDetail} icon="cal" variant="row" />
          <Tile href="/devocional" title="Devocional" detail="Reflexão diária" icon="leaf" variant="row" soon />
        </div>
        <h2 className="heading space">Atalhos de leitura</h2>
        <div className="chips">
          {shortcuts.map((s) => (
            <Link key={s.label} href={s.href} className="chip">
              {s.label}
            </Link>
          ))}
        </div>
        {position ? (
          <p className="subtle space">
            Você parou em {formatChapterRef(position.bookId, position.chapter)}
            {position.editionCode ? ` · ${position.editionCode}` : ""}.
          </p>
        ) : null}
        <div className="actions">
          <LinkButton href={readerHref({ bookId: 1, chapter: 1 })} icon="book">
            Abrir Bíblia
          </LinkButton>
          <LinkButton href={resume} icon="book">
            Continuar leitura
          </LinkButton>
          <RoundLink href="/biblia/salvos" label="Versículos salvos" icon="save" />
        </div>
      </section>
    </>
  );
}
