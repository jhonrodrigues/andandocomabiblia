import { describe, expect, it } from "vitest";
import { firstUnreadChapter, nextPlanChapter } from "@/modules/reading/flow";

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
});
