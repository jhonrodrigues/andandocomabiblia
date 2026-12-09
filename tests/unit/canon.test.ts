import { describe, expect, it } from "vitest";
import { BOOKS, formatChapterRef, getBookByOsis, isValidChapter, parseChapterLine } from "@/modules/bible/canon";
import { formatDayTitle } from "@/modules/plans/format";
import firstWeek from "@/modules/plans/data/primeira-semana-2027.json";

describe("cânone", () => {
  it("tem 66 livros e 1189 capítulos", () => {
    expect(BOOKS).toHaveLength(66);
    expect(BOOKS.reduce((n, b) => n + b.chapters, 0)).toBe(1189);
    expect(BOOKS[0].name).toBe("Gênesis");
    expect(BOOKS[65].name).toBe("Apocalipse");
  });

  it("valida capítulos", () => {
    expect(isValidChapter(1, 50)).toBe(true);
    expect(isValidChapter(1, 51)).toBe(false);
    expect(isValidChapter(19, 150)).toBe(true);
    expect(isValidChapter(67, 1)).toBe(false);
    expect(isValidChapter(1, 0)).toBe(false);
  });

  it("interpreta linhas do admin em capítulos individuais", () => {
    expect(parseChapterLine("Gênesis 5")).toEqual([{ bookId: 1, chapter: 5 }]);
    expect(parseChapterLine("gênesis 5–6")).toEqual([
      { bookId: 1, chapter: 5 },
      { bookId: 1, chapter: 6 },
    ]);
    expect(parseChapterLine("Genesis 1-2")?.length).toBe(2);
    expect(parseChapterLine("1 Samuel 3")).toEqual([{ bookId: 9, chapter: 3 }]);
    expect(parseChapterLine("Salmos 119")?.[0].bookId).toBe(19);
    expect(parseChapterLine("Gênesis 51")).toBeNull();
    expect(parseChapterLine("Livro Inventado 1")).toBeNull();
    expect(parseChapterLine("Gênesis")).toBeNull();
    expect(parseChapterLine("Gênesis 6–5")).toBeNull();
  });

  it("o calendário de referência só usa livros e capítulos válidos", () => {
    for (const day of firstWeek.days) {
      for (const c of day.chapters) {
        const book = getBookByOsis(c.book);
        expect(book, c.book).toBeDefined();
        expect(isValidChapter(book!.id, c.chapter)).toBe(true);
        expect(formatChapterRef(book!.id, c.chapter)).toBe(c.reference);
      }
    }
  });

  it("agrupa o título do dia como no protótipo", () => {
    const d3 = firstWeek.days[2].chapters.map((c) => ({ bookId: getBookByOsis(c.book)!.id, chapter: c.chapter }));
    expect(formatDayTitle(d3)).toBe("Gênesis 5–6 e Mateus 2");
  });
});
