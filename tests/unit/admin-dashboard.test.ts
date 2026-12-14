import { expect, it } from "vitest";
import { dashboardPeriod, dailySeries } from "@/modules/admin/dashboard-series";

it("aceita 30 dias e usa 7 para filtros inválidos ou repetidos", () => {
  expect(dashboardPeriod("30")).toBe(30);
  expect(dashboardPeriod("7")).toBe(7);
  expect(dashboardPeriod("all")).toBe("all");
  expect(dashboardPeriod("300")).toBe(30);
  expect(dashboardPeriod(["30", "7"])).toBe(30);
});

it("preenche dias sem registros e exclui datas fora da janela", () => {
  expect(dailySeries("2027-02-02", 7, [
    { day: "2027-01-26", count: 8n },
    { day: "2027-01-27", count: 2n },
    { day: "2027-02-02", count: 3n },
    { day: "2027-02-03", count: 9n },
  ])).toEqual([
    { day: "2027-01-27", count: 2 }, { day: "2027-01-28", count: 0 },
    { day: "2027-01-29", count: 0 }, { day: "2027-01-30", count: 0 },
    { day: "2027-01-31", count: 0 }, { day: "2027-02-01", count: 0 },
    { day: "2027-02-02", count: 3 },
  ]);
});
