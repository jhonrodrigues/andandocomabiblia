import { getBookById } from "@/modules/bible/canon";

/** "Gênesis 5–6 e Mateus 2": agrupa capítulos consecutivos do mesmo livro. */
export function formatDayTitle(chapters: { bookId: number; chapter: number }[]): string {
  const groups: { bookId: number; from: number; to: number }[] = [];
  for (const c of chapters) {
    const last = groups[groups.length - 1];
    if (last && last.bookId === c.bookId && last.to + 1 === c.chapter) last.to = c.chapter;
    else groups.push({ bookId: c.bookId, from: c.chapter, to: c.chapter });
  }
  const parts = groups.map((g) => `${getBookById(g.bookId)?.name ?? "Livro"} ${g.from === g.to ? g.from : `${g.from}–${g.to}`}`);
  if (parts.length <= 1) return parts[0] ?? "";
  return `${parts.slice(0, -1).join(", ")} e ${parts[parts.length - 1]}`;
}
