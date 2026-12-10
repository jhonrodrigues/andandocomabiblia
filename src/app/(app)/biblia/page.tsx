import Link from "next/link";
import type { Metadata } from "next";
import { Icon } from "@/components/ui/Icon";
import { Tile } from "@/components/ui/primitives";
import { campaignToday } from "@/lib/campaign";
import { longDate } from "@/lib/dates";
import { requirePageUser } from "@/modules/accounts/guards";
import { formatChapterRef } from "@/modules/bible/canon";
import { resolveReadingDay } from "@/modules/plans/service";
import { getPosition } from "@/modules/reading/personal";
import { getMemberProgress } from "@/modules/reading/progress";
import { firstUnreadChapter } from "@/modules/reading/flow";
import { readerHref } from "@/modules/reading/links";

export const metadata: Metadata = { title: "Bíblia" };

export default async function BiblePage() {
  const user = await requirePageUser();
  const today = campaignToday();
  const [progress, position] = await Promise.all([getMemberProgress(user.id, today), getPosition(user.id)]);
  const resolved = progress ? resolveReadingDay(progress.plan.days, today) : null;
  const day = resolved ? progress!.days.find((d) => d.date === resolved.day.date) : null;
  const pending = day ? firstUnreadChapter(day.chapters) : null;
  const resume = position
    ? readerHref({ bookId: position.bookId, chapter: position.chapter, edition: position.editionCode, date: position.planDate, mode: position.planDate ? undefined : "livre" })
    : pending && day ? readerHref({ bookId: pending.bookId, chapter: pending.chapter, date: day.date }) : null;
  const reference = position ? `${formatChapterRef(position.bookId, position.chapter)}${position.editionCode ? ` · ${position.editionCode}` : ""}` : pending?.reference;
  const dayTitle = day ? (resolved?.isToday ? "Leitura de hoje" : day.date < today ? "Última leitura publicada" : "Próxima leitura") : "Leitura do plano";

  return (
    <div className="bible-home">
      <header className="page-head"><h1>Bíblia</h1><p>Escolha como continuar sua caminhada.</p></header>
      <section className="bible-resume">
        <span className="box-icon"><Icon name="book" /></span>
        <div><h2>{position ? "Continue de onde parou" : "Comece sua leitura"}</h2><p>{reference ? `${position ? "Você parou em " : "Próximo capítulo: "}${reference}` : "Escolha um livro e comece a ler."}</p></div>
        <Link href={resume ?? "/biblia/explorar"} className="btn primary"><Icon name="book" />{position ? "Continuar leitura" : "Começar leitura"}</Link>
      </section>
      <div className="stack space">
        <Tile href={day ? `/leitura/${day.date}` : "/plano"} title={dayTitle} detail={day ? `${longDate(day.date)} · ${day.done} de ${day.total} capítulos lidos` : "Veja as leituras publicadas"} icon="cal" variant="row" />
        <Tile href="/biblia/explorar" title="Explorar a Bíblia" detail="Escolha edição, livro e capítulo" icon="book" variant="row" />
        <Tile href="/biblia/salvos" title="Versículos salvos" detail="Reveja seus versículos e notas" icon="save" variant="row" />
      </div>
    </div>
  );
}
