export interface Chapter { bookId: number; chapter: number; reference: string; read: boolean }
export interface Day { date: string; total: number; done: number; complete: boolean; title: string; chapters: Chapter[] }
export interface Plan {
  user: { name: string };
  durationDays: number;
  stats: { chaptersRead: number; daysComplete: number; streak: number; bestStreak: number };
  current: { date: string; isToday: boolean } | null;
  days: Day[];
}
export interface Edition { code: string; name: string; isDefault: boolean }

const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

/** "3 de janeiro de 2027", a partir de YYYY-MM-DD e sem passar pelo fuso do aparelho. */
export function longDate(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  return `${d} de ${MONTHS[m - 1]} de ${y}`;
}

/** "janeiro de 2027", a partir de YYYY-MM. */
export function monthTitle(month: string) {
  const [y, m] = month.split("-").map(Number);
  return `${MONTHS[m - 1]} de ${y}`;
}

export const monthsOf = (days: Pick<Day, "date">[]) => [...new Set(days.map((d) => d.date.slice(0, 7)))];

/** Edição preferida, se ainda ativa; senão a padrão; senão a primeira. */
export const pickEdition = (editions: Edition[], preferred: string | null) =>
  editions.find((e) => e.code === preferred) ?? editions.find((e) => e.isDefault) ?? editions[0] ?? null;
