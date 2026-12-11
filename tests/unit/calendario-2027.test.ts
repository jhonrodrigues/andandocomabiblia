import { describe, expect, it } from "vitest";
import { addDays } from "@/lib/dates";
import { BOOKS, getBookById, type ChapterRef } from "@/modules/bible/canon";
import { CALENDARIO_2027 } from "@/modules/plans/data/calendario-2027";
import { folhetoAbbr, parseFolheto, parseFolhetoDay } from "@/modules/plans/folheto";
import { nextSuggestions } from "@/components/admin/PlanEditor";

const PS = 19;
const lines = CALENDARIO_2027.trim().split("\n");
const days = parseFolheto(CALENDARIO_2027);

// Reescreve o dia no formato do folheto: AT (sem Salmos) · NT e Salmos, capítulos seguidos viram intervalo.
function formatFolhetoDay(refs: ChapterRef[]): string {
  const items: { bookId: number; from: number; to: number }[] = [];
  for (const r of refs) {
    const last = items.at(-1);
    if (last && last.bookId === r.bookId && last.to + 1 === r.chapter) last.to = r.chapter;
    else items.push({ bookId: r.bookId, from: r.chapter, to: r.chapter });
  }
  const text = (i: (typeof items)[number]) => `${folhetoAbbr(i.bookId)} ${i.from}${i.to > i.from ? `-${i.to}` : ""}`;
  const isAT = (i: (typeof items)[number]) => getBookById(i.bookId)!.testament === "AT" && i.bookId !== PS;
  return [items.filter(isAT), items.filter((i) => !isAT(i))]
    .map((g) => g.map(text).join("; "))
    .filter(Boolean)
    .join(" · ");
}

const allChapters = (bookIds: number[]) => bookIds.flatMap((id) => Array.from({ length: getBookById(id)!.chapters }, (_, i) => `${id}:${i + 1}`));
const ids = (pred: (b: (typeof BOOKS)[number]) => boolean) => BOOKS.filter(pred).map((b) => b.id);

describe("calendário 2027 do folheto", () => {
  it("tem 365 dias consecutivos de 1º/jan a 31/dez", () => {
    expect(days).toHaveLength(365);
    days.forEach((d, i) => expect(d.date).toBe(addDays("2027-01-01", i)));
  });

  it("reescrito no formato do folheto, volta idêntico ao texto impresso", () => {
    days.forEach((d, i) => expect(`${d.date} ${formatFolhetoDay(d.refs)}`).toBe(lines[i]));
  });

  it("percorre AT, Salmos e NT inteiros, cada capítulo uma vez e em ordem", () => {
    const seq = (pred: (r: ChapterRef) => boolean) => days.flatMap((d) => d.refs.filter(pred).map((r) => `${r.bookId}:${r.chapter}`));
    expect(seq((r) => r.bookId <= 39 && r.bookId !== PS)).toEqual(allChapters(ids((b) => b.testament === "AT" && b.id !== PS)));
    expect(seq((r) => r.bookId === PS)).toEqual(allChapters([PS]));
    expect(seq((r) => r.bookId >= 40)).toEqual(allChapters(ids((b) => b.testament === "NT")));
  });

  it("respeita o limite de 12 capítulos por dia", () => {
    expect(Math.max(...days.map((d) => d.refs.length))).toBeLessThanOrEqual(12);
  });

  it("diferencia Jó, João e Jonas e recusa item desconhecido", () => {
    expect(parseFolhetoDay("Jó 1 · Jo 2; Jn 3")).toEqual([
      { bookId: 18, chapter: 1 },
      { bookId: 43, chapter: 2 },
      { bookId: 32, chapter: 3 },
    ]);
    expect(() => parseFolhetoDay("Xx 1")).toThrow();
    expect(() => parseFolhetoDay("Gn 51")).toThrow();
  });
});

describe("sugestões \"+ próximo\" do editor", () => {
  const plan = days.map((d) => ({ date: d.date, label: d.date, refs: d.refs }));
  const before = (date: string) => plan.filter((d) => d.date < date);
  const used = (date: string) => new Set(before(date).flatMap((d) => d.refs.map((r) => `${r.bookId}:${r.chapter}`)));

  it("propõe a continuação de cada sequência, inclusive o Salmo de dias atrás", () => {
    // 10/jan no folheto: Gn 20-21 · Mt 7; o próximo Salmo (5) vem em 12/jan.
    expect(nextSuggestions(before("2027-01-10"), "2027-01-10", [], used("2027-01-10"))).toEqual([
      { bookId: 1, chapter: 20 },
      { bookId: 40, chapter: 7 },
      { bookId: 19, chapter: 5 },
    ]);
    const cur = [{ bookId: 1, chapter: 20 }];
    expect(nextSuggestions(before("2027-01-10"), "2027-01-10", cur, new Set([...used("2027-01-10"), "1:20"]))[0]).toEqual({ bookId: 1, chapter: 21 });
  });

  it("no fim do livro passa ao próximo e não repete capítulo já no plano", () => {
    // 24/jan: Gn 50; Êx 1 · Mt 17. Depois de Gn 50 vem Êx 1.
    expect(nextSuggestions([], "2027-01-24", [{ bookId: 1, chapter: 50 }], new Set(["1:50"]))).toEqual([{ bookId: 2, chapter: 1 }]);
    expect(nextSuggestions([], "2027-01-24", [{ bookId: 1, chapter: 50 }], new Set(["1:50", "2:1"]))).toEqual([]);
  });
});
