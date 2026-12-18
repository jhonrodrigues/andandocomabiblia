interface Chapter { bookId: number; chapter: number; read: boolean }

export function firstUnreadChapter<T extends Chapter>(chapters: T[]): T | null {
  return chapters.find((chapter) => !chapter.read) ?? null;
}

export function nextPlanChapter<T extends Chapter>(chapters: T[], bookId: number, chapter: number, dir: -1 | 1 = 1): T | null {
  const index = chapters.findIndex((item) => item.bookId === bookId && item.chapter === chapter);
  return index < 0 ? null : chapters[index + dir] ?? null;
}

/** Próximo dia do plano ainda não concluído, para quem quer adiantar a leitura. */
export function nextPlanDay<T extends { date: string; complete: boolean; chapters: Chapter[] }>(days: T[], date: string): T | null {
  return days.find((d) => d.date > date && !d.complete && d.chapters.length > 0) ?? null;
}
