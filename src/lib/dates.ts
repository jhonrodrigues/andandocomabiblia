// Datas "só dia" (YYYY-MM-DD) no fuso America/Sao_Paulo. Colunas @db.Date voltam como Date em UTC 00:00.

export const CAMPAIGN_TZ = "America/Sao_Paulo";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isDateOnly(value: string): boolean {
  if (!DATE_RE.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

export function toDateOnly(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function fromDateOnly(value: string): Date {
  if (!isDateOnly(value)) throw new Error(`Data inválida: ${value}`);
  return new Date(`${value}T00:00:00Z`);
}

/** Data de hoje em São Paulo (YYYY-MM-DD), sem depender do fuso do servidor. */
export function todayInCampaignTz(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: CAMPAIGN_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  return parts; // en-CA => YYYY-MM-DD
}

export function addDays(value: string, days: number): string {
  const d = fromDateOnly(value);
  d.setUTCDate(d.getUTCDate() + days);
  return toDateOnly(d);
}

export function diffDays(from: string, to: string): number {
  return Math.round((fromDateOnly(to).getTime() - fromDateOnly(from).getTime()) / 86_400_000);
}

const WEEKDAYS_SHORT = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const WEEKDAYS_LONG = ["Domingo", "Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado"];
const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

export const weekdayShort = (v: string) => WEEKDAYS_SHORT[fromDateOnly(v).getUTCDay()];
export const dayOfMonth = (v: string) => String(fromDateOnly(v).getUTCDate());
export const monthName = (v: string) => MONTHS[fromDateOnly(v).getUTCMonth()];

/** "3 de janeiro de 2027" */
export function longDate(v: string): string {
  const d = fromDateOnly(v);
  return `${d.getUTCDate()} de ${MONTHS[d.getUTCMonth()]} de ${d.getUTCFullYear()}`;
}

/** "Domingo, 3 de janeiro de 2027" */
export function longDateWithWeekday(v: string): string {
  return `${WEEKDAYS_LONG[fromDateOnly(v).getUTCDay()]}, ${longDate(v)}`;
}

/** "Janeiro de 2027" */
export function monthTitle(v: string): string {
  const m = monthName(v);
  return `${m[0].toUpperCase()}${m.slice(1)} de ${fromDateOnly(v).getUTCFullYear()}`;
}
