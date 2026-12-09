// Regras puras de progresso (sem banco): facilita testar conclusão de dia e sequência.
import { addDays } from "@/lib/dates";

export interface PlanDayChapters {
  date: string;
  chapters: { bookId: number; chapter: number }[];
}

export interface DayProgress {
  date: string;
  total: number;
  done: number;
  complete: boolean;
}

export const chapterKey = (date: string, bookId: number, chapter: number) => `${date}:${bookId}:${chapter}`;

/** Um dia só está concluído quando TODOS os seus capítulos estão marcados. */
export function computeDays(days: PlanDayChapters[], doneKeys: ReadonlySet<string>): DayProgress[] {
  return days.map((d) => {
    const done = d.chapters.filter((c) => doneKeys.has(chapterKey(d.date, c.bookId, c.chapter))).length;
    return { date: d.date, total: d.chapters.length, done, complete: d.chapters.length > 0 && done === d.chapters.length };
  });
}

/** Datas consecutivas concluídas terminando hoje (ou ontem, se hoje ainda não foi concluído). */
export function computeStreak(completeDates: ReadonlySet<string>, today: string): number {
  let cursor = completeDates.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (completeDates.has(cursor)) {
    n++;
    cursor = addDays(cursor, -1);
  }
  return n;
}

/** Maior sequência de datas consecutivas concluídas (histórico, não só a atual). */
export function computeBestStreak(completeDates: ReadonlySet<string>): number {
  let best = 0;
  for (const d of completeDates) {
    if (completeDates.has(addDays(d, -1))) continue; // só começa no início de uma sequência
    let n = 0;
    let cursor = d;
    while (completeDates.has(cursor)) {
      n++;
      cursor = addDays(cursor, 1);
    }
    best = Math.max(best, n);
  }
  return best;
}
