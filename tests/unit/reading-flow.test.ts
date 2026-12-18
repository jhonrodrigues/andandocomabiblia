import { describe, expect, it } from "vitest";
import { firstUnreadChapter, nextPlanChapter, nextPlanDay } from "@/modules/reading/flow";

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
  it("segue a ordem do dia, inclusive ao mudar de livro", () => {
    expect(nextPlanChapter(chapters, 1, 5)).toEqual(chapters[1]);
    expect(nextPlanChapter(chapters, 1, 6)).toEqual(chapters[2]);
    expect(nextPlanChapter(chapters, 40, 2)).toBeNull();
    expect(nextPlanChapter(chapters, 1, 99)).toBeNull();
  });
  it("volta pela ordem do dia e para no primeiro capítulo", () => {
    expect(nextPlanChapter(chapters, 40, 2, -1)).toEqual(chapters[1]);
    expect(nextPlanChapter(chapters, 1, 5, -1)).toBeNull();
    expect(nextPlanChapter(chapters, 1, 99, -1)).toBeNull();
  });
  it("adianta para o próximo dia pendente", () => {
    const days = ["01", "02", "03"].map((d) => ({ date: `2027-01-${d}`, complete: d === "02", chapters }));
    expect(nextPlanDay(days, "2027-01-01")?.date).toBe("2027-01-03");
    expect(nextPlanDay(days, "2027-01-03")).toBeNull();
  });
});
