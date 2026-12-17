// Datas "só dia" (YYYY-MM-DD), sem passar pelo fuso do aparelho. Mesmos textos de src/lib/dates.ts no site.
const WEEKDAYS_SHORT = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const WEEKDAYS_LONG = ["Domingo", "Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado"];
const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

const utc = (date: string) => new Date(`${date}T00:00:00Z`);
const iso = (d: Date) => d.toISOString().slice(0, 10);

export function addDays(date: string, days: number) {
  const d = utc(date);
  d.setUTCDate(d.getUTCDate() + days);
  return iso(d);
}

/** Soma meses a um "YYYY-MM". */
export function addMonths(month: string, delta: number) {
  const d = utc(`${month}-01`);
  d.setUTCMonth(d.getUTCMonth() + delta);
  return iso(d).slice(0, 7);
}

/** Dias do mês e o dia da semana (0 = domingo) em que ele começa. */
export function monthGrid(month: string) {
  const first = `${month}-01`;
  const days: string[] = [];
  for (let d = first; d.startsWith(month); d = addDays(d, 1)) days.push(d);
  return { offset: utc(first).getUTCDay(), days };
}

export const weekdayShort = (date: string) => WEEKDAYS_SHORT[utc(date).getUTCDay()];

/** "3 de janeiro de 2027" */
export function longDate(date: string) {
  const d = utc(date);
  return `${d.getUTCDate()} de ${MONTHS[d.getUTCMonth()]} de ${d.getUTCFullYear()}`;
}

/** "Domingo, 3 de janeiro de 2027" */
export const longDateWithWeekday = (date: string) => `${WEEKDAYS_LONG[utc(date).getUTCDay()]}, ${longDate(date)}`;

/** "Janeiro de 2027" */
export function monthTitle(month: string) {
  const name = MONTHS[Number(month.slice(5, 7)) - 1];
  return `${name[0].toUpperCase()}${name.slice(1)} de ${month.slice(0, 4)}`;
}

// Brasília não tem horário de verão desde 2019: UTC-3 fixo.
const brasilia = (d: Date) => new Date(d.getTime() - 3 * 3_600_000);

/** "09:05" no horário de Brasília. */
export const brasiliaTime = (value: string) => brasilia(new Date(value)).toISOString().slice(11, 16);

export function greeting(now = new Date()) {
  const hour = brasilia(now).getUTCHours();
  return hour < 5 || hour >= 18 ? "Boa noite" : hour < 12 ? "Bom dia" : "Boa tarde";
}
