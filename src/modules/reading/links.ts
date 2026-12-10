import { getBookById, getBookByOsis } from "@/modules/bible/canon";

export function readerHref(opts: { bookId: number; chapter: number; edition?: string | null; date?: string | null; mode?: "livre"; verse?: number | null }): string {
  const book = getBookById(opts.bookId);
  const q = new URLSearchParams();
  if (opts.edition) q.set("ed", opts.edition);
  if (opts.date) q.set("dia", opts.date);
  if (opts.mode) q.set("modo", opts.mode);
  const qs = q.toString();
  const fragment = opts.verse && Number.isInteger(opts.verse) && opts.verse > 0 ? `#versiculo-${opts.verse}` : "";
  return `/biblia/ler/${book?.osis ?? "Gen"}/${opts.chapter}${qs ? `?${qs}` : ""}${fragment}`;
}

export const bookIdFromSlug = (slug: string): number | null => getBookByOsis(slug)?.id ?? null;
