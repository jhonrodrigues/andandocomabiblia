import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ReaderClient } from "@/components/reader/ReaderClient";
import { PageHead } from "@/components/ui/primitives";
import { campaignToday } from "@/lib/campaign";
import { isDateOnly, longDate } from "@/lib/dates";
import { requirePageUser } from "@/modules/accounts/guards";
import { BOOKS, getBookById, isValidChapter } from "@/modules/bible/canon";
import { listActiveEditions, resolveEdition } from "@/modules/bible/service";
import { bookIdFromSlug, readerHref } from "@/modules/reading/links";
import { getPreference, listHighlights, listSavedForChapter } from "@/modules/reading/personal";
import { getMemberProgress } from "@/modules/reading/progress";
import { getFreeRead } from "@/modules/reading/free-reading";
import { nextPlanChapter } from "@/modules/reading/flow";

export const metadata: Metadata = { title: "Leitor" };

function neighbor(bookId: number, chapter: number, dir: -1 | 1): { bookId: number; chapter: number } | null {
  const book = getBookById(bookId)!;
  const c = chapter + dir;
  if (c >= 1 && c <= book.chapters) return { bookId, chapter: c };
  const other = getBookById(bookId + dir);
  if (!other) return null;
  return { bookId: other.id, chapter: dir === 1 ? 1 : other.chapters };
}

export default async function ReaderPage({
  params,
  searchParams,
}: {
  params: Promise<{ book: string; chapter: string }>;
  searchParams: Promise<{ ed?: string; dia?: string; modo?: string }>;
}) {
  const { book: slug, chapter: chapterParam } = await params;
  const sp = await searchParams;
  const bookId = bookIdFromSlug(slug);
  const chapter = Number(chapterParam);
  if (!bookId || !isValidChapter(bookId, chapter)) notFound();

  const user = await requirePageUser();
  const [pref, editions, highlights, saved, progress, freeRead] = await Promise.all([
    getPreference(user.id),
    listActiveEditions(),
    listHighlights(user.id, bookId, chapter),
    listSavedForChapter(user.id, bookId, chapter),
    getMemberProgress(user.id, campaignToday()),
    getFreeRead(user.id, bookId, chapter),
  ]);
  const edition = await resolveEdition(sp.ed, pref?.editionCode);
  const book = getBookById(bookId)!;

  if (!edition) {
    return (
      <>
        <PageHead title={`${book.name} ${chapter}`} detail="Leitor da Bíblia" back="/biblia" />
        <p className="empty" role="alert">
          Nenhuma edição da Bíblia está ativa no momento. Avise a equipe da campanha.
        </p>
      </>
    );
  }

  // Contexto do plano: só vale se o dia estiver publicado e contiver este capítulo.
  const matches = progress?.days.filter((d) => d.chapters.some((c) => c.bookId === bookId && c.chapter === chapter)) ?? [];
  // Sem contexto explícito, associa ao plano apenas quando a referência aparece em um único dia publicado.
  const day = sp.modo === "livre" ? undefined : sp.dia && isDateOnly(sp.dia) ? matches.find((d) => d.date === sp.dia) : !sp.dia && matches.length === 1 ? matches[0] : undefined;
  const inDay = day?.chapters.find((c) => c.bookId === bookId && c.chapter === chapter);
  const plan = day && inDay ? { date: day.date, read: inDay.read, dayDone: day.done, dayTotal: day.total } : null;

  const link = (n: { bookId: number; chapter: number } | null) =>
    n
      ? readerHref({
          ...n,
          edition: edition.code,
          date: plan && day?.chapters.some((c) => c.bookId === n.bookId && c.chapter === n.chapter) ? plan.date : null,
          mode: sp.modo === "livre" ? "livre" : undefined,
        })
      : null;

  return (
    <div className="reader-page">
      <ReaderClient
        key={`${edition.code}:${bookId}:${chapter}`}
        userId={user.id}
        editions={editions.map((e) => ({ code: e.code, name: e.name }))}
        editionCode={edition.code}
        books={BOOKS.map((b) => ({ id: b.id, name: b.name, chapters: b.chapters }))}
        bookId={bookId}
        chapter={chapter}
        fontSize={pref?.fontSize ?? 18}
        highlights={highlights}
        saved={saved.map((s) => ({ id: s.id, verse: s.verse, note: s.note }))}
        plan={plan}
        freeRead={freeRead}
        backHref={plan ? `/leitura/${plan.date}` : "/biblia"}
        planDateLabel={plan ? longDate(plan.date) : null}
        freeMode={sp.modo === "livre"}
        nextPlanHref={plan && day ? (() => { const next = nextPlanChapter(day.chapters, bookId, chapter); return next ? readerHref({ bookId: next.bookId, chapter: next.chapter, edition: edition.code, date: plan.date }) : null; })() : null}
        prevHref={link(neighbor(bookId, chapter, -1))}
        nextHref={link(neighbor(bookId, chapter, 1))}
        prevChapter={neighbor(bookId, chapter, -1)}
        nextChapter={neighbor(bookId, chapter, 1)}
      />
    </div>
  );
}
