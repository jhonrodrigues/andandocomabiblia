import { addDays } from "@/lib/dates";

export function dashboardPeriod(value: unknown): 7 | 30 | "all" {
  return value === "all" ? "all" : value === "7" ? 7 : 30;
}

export function dailySeries(today: string, period: 7 | 30, rows: { day: string; count: bigint }[]) {
  const counts = new Map(rows.map(({ day, count }) => [day, Number(count)]));
  return Array.from({ length: period }, (_, i) => {
    const day = addDays(today, i - period + 1);
    return { day, count: counts.get(day) ?? 0 };
  });
}

export function rankEngagement(rows: { id: string; name: string; days: number; actions: number; medals: number }[]) {
  let position = 0;
  const sorted = rows.filter((row) => row.days > 0).sort((a, b) => b.days - a.days || a.name.localeCompare(b.name, "pt-BR") || a.id.localeCompare(b.id));
  return sorted.slice(0, 10).map((row, i) => {
    if (sorted[i - 1]?.days !== row.days) position = i + 1;
    return { ...row, position };
  });
}
