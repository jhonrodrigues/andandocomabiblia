import { describe, expect, it } from "vitest";
import { chapterKey, computeDays, computeStreak } from "@/modules/reading/progress-calc";

const days = [
  { date: "2027-01-01", chapters: [{ bookId: 1, chapter: 1 }, { bookId: 1, chapter: 2 }, { bookId: 40, chapter: 1 }] },
  { date: "2027-01-02", chapters: [{ bookId: 1, chapter: 3 }, { bookId: 1, chapter: 4 }] },
  { date: "2027-01-03", chapters: [{ bookId: 1, chapter: 5 }] },
];
const all = (d: (typeof days)[number]) => d.chapters.map((c) => chapterKey(d.date, c.bookId, c.chapter));

describe("progresso", () => {
  it("o dia só conclui quando todos os capítulos estão marcados", () => {
    const keys = new Set(all(days[0]).slice(0, 2));
    expect(computeDays(days, keys)[0]).toMatchObject({ done: 2, total: 3, complete: false });
    keys.add(all(days[0])[2]);
    expect(computeDays(days, keys)[0]).toMatchObject({ done: 3, complete: true });
  });

  it("desmarcar um capítulo reabre o dia", () => {
    const keys = new Set(all(days[0]));
    expect(computeDays(days, keys)[0].complete).toBe(true);
    keys.delete(all(days[0])[1]);
    expect(computeDays(days, keys)[0].complete).toBe(false);
  });

  it("dia sem capítulos nunca é concluído", () => {
    expect(computeDays([{ date: "2027-01-09", chapters: [] }], new Set())[0].complete).toBe(false);
  });

  it("marcações da mesma chave não duplicam (conjunto)", () => {
    const keys = new Set([...all(days[2]), ...all(days[2])]);
    expect(keys.size).toBe(1);
  });

  it("sequência conta datas consecutivas até hoje ou ontem", () => {
    const done = new Set(["2027-01-01", "2027-01-02", "2027-01-03"]);
    expect(computeStreak(done, "2027-01-03")).toBe(3);
    expect(computeStreak(done, "2027-01-04")).toBe(3); // hoje ainda não concluído
    expect(computeStreak(done, "2027-01-05")).toBe(0);
    expect(computeStreak(new Set(["2027-01-01", "2027-01-03"]), "2027-01-03")).toBe(1);
  });
});
