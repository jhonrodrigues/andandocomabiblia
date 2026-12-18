import { describe, expect, it } from "vitest";
import { firstUnreadChapter, nextPlanDay, planStep } from "@/modules/reading/flow";

const chapters = [
  { bookId: 1, chapter: 5, read: true },
  { bookId: 1, chapter: 6, read: false },
  { bookId: 40, chapter: 2, read: false },
];

describe("fluxo da leitura do plano", () => {
  it("começa pelo primeiro capítulo pendente", () => {
    expect(firstUnreadChapter(chapters)).toEqual(chapters[1]);
    expect(firstUnreadChapter(chapters.map((c) => ({ ...c, read: true })))).toBeNull();
    expect(firstUnreadChapter([])).toBeNull();
  });
  it("segue a ordem do plano, de um livro e de um dia para o outro", () => {
    const days = [{ date: "2027-01-01", chapters }, { date: "2027-01-02", chapters: [{ bookId: 1, chapter: 7, read: false }] }];
    expect(planStep(days, "2027-01-01", 1, 6, 1)).toEqual({ bookId: 40, chapter: 2, date: "2027-01-01" });
    expect(planStep(days, "2027-01-01", 40, 2, 1)).toEqual({ bookId: 1, chapter: 7, date: "2027-01-02" });
    expect(planStep(days, "2027-01-02", 1, 7, -1)).toEqual({ bookId: 40, chapter: 2, date: "2027-01-01" });
    expect(planStep(days, "2027-01-02", 1, 7, 1)).toBeNull();
    expect(planStep(days, "2027-01-01", 1, 5, -1)).toBeNull();
    expect(planStep(days, "2027-01-01", 1, 99, 1)).toBeNull();
  });
  it("adianta para o próximo dia pendente", () => {
    const days = ["01", "02", "03"].map((d) => ({ date: `2027-01-${d}`, complete: d === "02", chapters }));
    expect(nextPlanDay(days, "2027-01-01")?.date).toBe("2027-01-03");
    expect(nextPlanDay(days, "2027-01-03")).toBeNull();
  });
});
