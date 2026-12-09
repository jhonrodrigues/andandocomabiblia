import { addDays, isDateOnly } from "@/lib/dates";
import { getBookByOsis, parseChapterLine, type ChapterRef } from "@/modules/bible/canon";

export interface ImportDay {
  date: string;
  refs: ChapterRef[];
}
export interface ImportIssue {
  line: number;
  text: string;
  reason: string;
}
export interface ImportReport {
  days: ImportDay[];
  issues: ImportIssue[];
  duplicates: string[];
  missingDates: string[]; // datas dentro do período do plano sem leitura
  outOfRange: string[]; // datas fora do período do plano
  totalChapters: number;
}

/**
 * Lê o calendário em dois formatos:
 *  - JSON no formato de referência: { days: [{ date, chapters: [{ book (OSIS), chapter }] }] }
 *  - Texto/CSV: "AAAA-MM-DD;Gênesis 1;Gênesis 2;Mateus 1" (separador ; ou tabulação), uma data por linha.
 * Nada é gravado aqui: só interpreta e valida.
 */
export function parseCalendar(raw: string, plan: { startDate: string; durationDays: number }): ImportReport {
  const issues: ImportIssue[] = [];
  const found = new Map<string, ImportDay>();
  const duplicates: string[] = [];

  const add = (line: number, text: string, date: string, refs: ChapterRef[] | null, reason?: string) => {
    if (!isDateOnly(date)) return issues.push({ line, text, reason: "Data inválida (use AAAA-MM-DD)." });
    if (!refs || refs.length === 0) return issues.push({ line, text, reason: reason ?? "Nenhum capítulo reconhecido." });
    if (found.has(date)) {
      duplicates.push(date);
      return issues.push({ line, text, reason: `Data repetida (${date}).` });
    }
    const seen = new Set<string>();
    const unique = refs.filter((r) => (seen.has(`${r.bookId}:${r.chapter}`) ? false : (seen.add(`${r.bookId}:${r.chapter}`), true)));
    found.set(date, { date, refs: unique });
  };

  const trimmed = raw.trim();
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    try {
      const json = JSON.parse(trimmed) as { days?: { date?: string; chapters?: { book?: string; chapter?: number }[] }[] };
      (json.days ?? []).forEach((d, i) => {
        const refs: ChapterRef[] = [];
        let bad = "";
        for (const c of d.chapters ?? []) {
          const book = c.book ? getBookByOsis(c.book) : undefined;
          if (!book || !c.chapter || c.chapter < 1 || c.chapter > book.chapters) bad = `Capítulo inválido: ${c.book} ${c.chapter}.`;
          else refs.push({ bookId: book.id, chapter: c.chapter });
        }
        add(i + 1, `${d.date}`, String(d.date ?? ""), bad ? null : refs, bad);
      });
    } catch {
      issues.push({ line: 1, text: trimmed.slice(0, 60), reason: "JSON inválido." });
    }
  } else {
    trimmed.split(/\r?\n/).forEach((text, i) => {
      const line = text.trim();
      if (!line || line.startsWith("#")) return;
      const parts = line.split(/[;\t]/).map((p) => p.trim()).filter(Boolean);
      const [date, ...items] = parts;
      if (/^data$/i.test(date)) return; // cabeçalho
      const refs: ChapterRef[] = [];
      for (const item of items) {
        const r = parseChapterLine(item);
        if (!r) return issues.push({ line: i + 1, text: line, reason: `Não reconheci "${item}".` });
        refs.push(...r);
      }
      add(i + 1, line, date, refs, items.length ? undefined : "Nenhum capítulo na linha.");
    });
  }

  const days = [...found.values()].sort((a, b) => a.date.localeCompare(b.date));
  const end = addDays(plan.startDate, plan.durationDays - 1);
  const outOfRange = days.filter((d) => d.date < plan.startDate || d.date > end).map((d) => d.date);
  const inRange = new Set(days.map((d) => d.date));
  const missingDates: string[] = [];
  for (let i = 0; i < plan.durationDays; i++) {
    const d = addDays(plan.startDate, i);
    if (!inRange.has(d)) missingDates.push(d);
  }
  return { days, issues, duplicates, missingDates, outOfRange, totalChapters: days.reduce((n, d) => n + d.refs.length, 0) };
}
