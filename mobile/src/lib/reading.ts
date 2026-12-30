import { addDays } from "./dates";

export interface Chapter { bookId: number; chapter: number; reference: string; read: boolean }
export interface Day { date: string; total: number; done: number; complete: boolean; title: string; chapters: Chapter[] }
export interface Plan {
  user: { name: string };
  today: string;
  startDate: string | null;
  durationDays: number;
  stats: { chaptersRead: number; daysComplete: number; streak: number; bestStreak: number };
  current: { date: string; isToday: boolean } | null;
  days: Day[];
}
export interface Book { id: number; name: string; chapters: number }
export interface Edition { code: string; name: string; isDefault: boolean }
export interface Ref { bookId: number; chapter: number }
/** Onde a leitura da Bíblia parou; o plano retoma pelo primeiro capítulo pendente. */
export interface Position extends Ref { editionCode: string | null; reference: string }

/** Edição pedida, se ainda ativa; senão a próxima candidata, a padrão ou a primeira. */
export const pickEdition = (editions: Edition[], ...wanted: (string | null | undefined)[]) =>
  wanted.map((code) => editions.find((e) => e.code === code)).find(Boolean) ?? editions.find((e) => e.isDefault) ?? editions[0] ?? null;

export const currentDay = (plan: Plan) => plan.days.find((d) => d.date === plan.current?.date) ?? null;

/** Dia do plano a que a leitura pertence. Sem data explícita, é leitura livre da Bíblia. */
export function planDayFor(days: Day[], ref: Ref, opts: { date?: string; free?: boolean } = {}) {
  if (opts.free || !opts.date) return null;
  return days.find((d) => d.date === opts.date && d.chapters.some((c) => c.bookId === ref.bookId && c.chapter === ref.chapter)) ?? null;
}

/** Próximo dia do plano ainda não concluído, para quem quer adiantar a leitura. */
export const nextPlanDay = (days: Day[], date: string) => days.find((d) => d.date > date && !d.complete && d.chapters.length > 0) ?? null;

/** Capítulo vizinho na ordem do plano; nas pontas do dia, segue para o dia seguinte ou volta ao anterior. */
export function planStep(days: Day[], date: string, ref: Ref, dir: -1 | 1): (Ref & { date: string }) | null {
  const all = days.flatMap((d) => d.chapters.map((c) => ({ bookId: c.bookId, chapter: c.chapter, date: d.date })));
  const index = all.findIndex((c) => c.date === date && c.bookId === ref.bookId && c.chapter === ref.chapter);
  return index < 0 ? null : all[index + dir] ?? null;
}

/** Capítulo vizinho, atravessando a fronteira entre livros. */
export function neighbor(books: Book[], { bookId, chapter }: Ref, dir: -1 | 1): Ref | null {
  const book = books.find((b) => b.id === bookId);
  if (!book) return null;
  const next = chapter + dir;
  if (next >= 1 && next <= book.chapters) return { bookId, chapter: next };
  const other = books.find((b) => b.id === bookId + dir);
  return other ? { bookId: other.id, chapter: dir === 1 ? 1 : other.chapters } : null;
}

export function readerHref(o: Ref & { edition?: string | null; date?: string | null; free?: boolean; verse?: number | null }) {
  const q = [o.edition && `ed=${encodeURIComponent(o.edition)}`, o.date && `dia=${o.date}`, o.free && "modo=livre", o.verse && `versiculo=${o.verse}`].filter(Boolean).join("&");
  return `/biblia/ler/${o.bookId}/${o.chapter}${q ? `?${q}` : ""}`;
}

/** [1,2,3,5] → "1-3,5" */
export function formatVerseRanges(verses: number[]) {
  const sorted = [...new Set(verses)].sort((a, b) => a - b);
  const parts: string[] = [];
  for (let i = 0; i < sorted.length; ) {
    let j = i;
    while (j + 1 < sorted.length && sorted[j + 1] === sorted[j] + 1) j++;
    parts.push(j > i ? `${sorted[i]}-${sorted[j]}` : String(sorted[i]));
    i = j + 1;
  }
  return parts.join(",");
}

/** Token de presença de um link (…/ebd/presenca/<token>) ou de um código colado. */
export function extractCheckinToken(input: string) {
  const text = input.trim();
  return /\/ebd\/presenca\/([A-Za-z0-9_-]{16,64})(?:[/?#]|$)/.exec(text)?.[1] ?? (/^[A-Za-z0-9_-]{16,64}$/.test(text) ? text : null);
}

/** Próximos lembretes: dias do plano ainda não concluídos, no horário de Brasília. */
export function upcomingReminders(days: Day[], time: string, now: Date, max: number) {
  const until = addDays(now.toISOString().slice(0, 10), 120);
  return days
    .filter((d) => !d.complete && d.date <= until)
    .map((d) => ({ at: new Date(`${d.date}T${time}:00-03:00`), date: d.date, title: d.title }))
    .filter((r) => r.at > now)
    .slice(0, max);
}

type Point = { dx: number; dy: number };

/** Troca de capítulo: ignora rolagem vertical e toques curtos. */
export const chapterSwipe = ({ dx, dy }: Point): -1 | 1 | null => (Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.5 ? null : dx < 0 ? 1 : -1);

/** Troca de etapa do devocional: gesto vertical longo, ou curto e rápido (velocidade em px/ms). */
export const stageSwipe = ({ dx, dy }: Point, velocity: number): -1 | 1 | null =>
  Math.abs(dy) < Math.abs(dx) * 1.4 || (Math.abs(dy) < 70 && !(Math.abs(dy) >= 35 && Math.abs(velocity) > 0.45)) ? null : dy < 0 ? 1 : -1;

type Edge = { top: boolean; end: boolean };
/** Troca de etapa em texto longo no Android: arraste rápido que começa e termina na mesma borda (velocidade do dedo em dp/ms). */
export const edgeFling = (from: Edge, to: Edge, velocity: number): -1 | 1 | null =>
  velocity < -0.3 && from.end && to.end ? 1 : velocity > 0.3 && from.top && to.top ? -1 : null;
