import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { Tile } from "@/components/ui/primitives";
import { requirePageUser } from "@/modules/accounts/guards";
import { readerHref } from "@/modules/reading/links";
import { getPosition } from "@/modules/reading/personal";

export const metadata: Metadata = { title: "Bíblia" };

export default async function BiblePage() {
  const user = await requirePageUser();
  const position = await getPosition(user.id);
  const resume = readerHref(position ? { bookId: position.bookId, chapter: position.chapter, edition: position.editionCode, mode: "livre" } : { bookId: 1, chapter: 1, mode: "livre" });

  return (
    <div className="bible-home">
      <header className="page-head"><h1>Bíblia</h1><p>Leia no seu ritmo, do capítulo que quiser.</p></header>
      <section className="bible-resume">
        <span className="box-icon"><Icon name="book" /></span>
        <div><h2>{position ? "Continue de onde parou" : "Comece sua leitura"}</h2><p>{position ? `Você parou em ${position.reference}${position.editionCode ? ` · ${position.editionCode}` : ""}` : "Comece por Gênesis 1 ou escolha um livro abaixo."}</p></div>
        <Link href={resume} className="btn primary"><Icon name="book" />{position ? "Continuar leitura" : "Começar leitura"}</Link>
      </section>
      <div className="stack space">
        <Tile href="/biblia/explorar" title="Explorar a Bíblia" detail="Escolha edição, livro e capítulo" icon="book" variant="row" />
        <Tile href="/biblia/salvos" title="Versículos salvos" detail="Reveja seus versículos e notas" icon="save" variant="row" />
        <Tile href="/momento" title="Meu Momento" detail="Seu espaço pessoal de reflexão" icon="book" variant="row" />
      </div>
    </div>
  );
}
