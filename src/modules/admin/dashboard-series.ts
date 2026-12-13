import { addDays } from "@/lib/dates";

export function dashboardPeriod(value: unknown): 7 | 30 {
  return value === "30" ? 30 : 7;
}

export function dailySeries(today: string, period: 7 | 30, rows: { day: string; count: bigint }[]) {
  const counts = new Map(rows.map(({ day, count }) => [day, Number(count)]));
  return Array.from({ length: period }, (_, i) => {
    const day = addDays(today, i - period + 1);
    return { day, count: counts.get(day) ?? 0 };
  });
}
