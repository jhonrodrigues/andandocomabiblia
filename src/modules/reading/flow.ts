interface Chapter { bookId: number; chapter: number; read: boolean }

export function firstUnreadChapter<T extends Chapter>(chapters: T[]): T | null {
  return chapters.find((chapter) => !chapter.read) ?? null;
}

/** Capítulo vizinho na ordem do plano; nas pontas do dia, segue para o dia seguinte ou volta ao anterior. */
export function planStep(days: { date: string; chapters: Chapter[] }[], date: string, bookId: number, chapter: number, dir: -1 | 1) {
  const all = days.flatMap((d) => d.chapters.map((c) => ({ bookId: c.bookId, chapter: c.chapter, date: d.date })));
  const index = all.findIndex((c) => c.date === date && c.bookId === bookId && c.chapter === chapter);
  return index < 0 ? null : all[index + dir] ?? null;
}

/** Próximo dia do plano ainda não concluído, para quem quer adiantar a leitura. */
export function nextPlanDay<T extends { date: string; complete: boolean; chapters: Chapter[] }>(days: T[], date: string): T | null {
  return days.find((d) => d.date > date && !d.complete && d.chapters.length > 0) ?? null;
}
