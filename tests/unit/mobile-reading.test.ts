import { expect, it } from "vitest";
import { longDate, monthsOf, monthTitle, pickEdition } from "../../mobile/src/lib/reading";

const editions = [{ code: "A", name: "A", isDefault: false }, { code: "B", name: "B", isDefault: true }];

it("escolhe a edição preferida, a padrão ou nenhuma", () => {
  expect(pickEdition(editions, "A")?.code).toBe("A");
  expect(pickEdition(editions, "inativa")?.code).toBe("B");
  expect(pickEdition(editions.slice(0, 1), null)?.code).toBe("A");
  expect(pickEdition([], null)).toBeNull();
});

it("formata datas e meses sem deslocar o dia", () => {
  expect(longDate("2027-01-01")).toBe("1 de janeiro de 2027");
  expect(monthTitle("2027-03")).toBe("março de 2027");
  expect(monthsOf([{ date: "2027-01-31" }, { date: "2027-02-01" }, { date: "2027-02-02" }])).toEqual(["2027-01", "2027-02"]);
});
