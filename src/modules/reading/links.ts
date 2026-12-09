import { getBookById, getBookByOsis } from "@/modules/bible/canon";

export function readerHref(opts: { bookId: number; chapter: number; edition?: string | null; date?: string | null }): string {
  const book = getBookById(opts.bookId);
  const q = new URLSearchParams();
  if (opts.edition) q.set("ed", opts.edition);
  if (opts.date) q.set("dia", opts.date);
  const qs = q.toString();
  return `/biblia/ler/${book?.osis ?? "Gen"}/${opts.chapter}${qs ? `?${qs}` : ""}`;
}

export const bookIdFromSlug = (slug: string): number | null => getBookByOsis(slug)?.id ?? null;
