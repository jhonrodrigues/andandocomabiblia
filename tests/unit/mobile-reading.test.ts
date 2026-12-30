import { describe, expect, it } from "vitest";
import { addDays, addMonths, greeting, longDateWithWeekday, monthGrid, monthTitle } from "../../mobile/src/lib/dates";
import { chapterSwipe, edgeFling, extractCheckinToken, formatVerseRanges, neighbor, nextPlanDay, pickEdition, planDayFor, planStep, readerHref, stageSwipe, upcomingReminders, type Day } from "../../mobile/src/lib/reading";

const editions = [{ code: "A", name: "A", isDefault: false }, { code: "B", name: "B", isDefault: true }];
const day = (date: string, chapters: [number, number][], complete = false): Day => ({ date, title: date, total: chapters.length, done: complete ? chapters.length : 0, complete, chapters: chapters.map(([bookId, chapter]) => ({ bookId, chapter, reference: "", read: complete })) });

it("escolhe a edição pedida, a padrão ou nenhuma", () => {
  expect(pickEdition(editions, "A")?.code).toBe("A");
  expect(pickEdition(editions, "inativa", "A")?.code).toBe("A");
  expect(pickEdition(editions, "inativa")?.code).toBe("B");
  expect(pickEdition(editions.slice(0, 1), null)?.code).toBe("A");
  expect(pickEdition([], null)).toBeNull();
});

it("trata datas sem deslocar o dia", () => {
  expect(longDateWithWeekday("2027-01-03")).toBe("Domingo, 3 de janeiro de 2027");
  expect(monthTitle("2027-03")).toBe("Março de 2027");
  expect(addDays("2027-02-28", 1)).toBe("2027-03-01");
  expect(addMonths("2027-01", -1)).toBe("2026-12");
  expect(monthGrid("2027-02")).toMatchObject({ offset: 1, days: { length: 28 } });
  expect(greeting(new Date("2027-01-03T02:59:00Z"))).toBe("Boa noite");
  expect(greeting(new Date("2027-01-03T12:00:00Z"))).toBe("Bom dia");
});

describe("contexto do plano no leitor", () => {
  const days = [day("2027-01-01", [[1, 1], [1, 2]]), day("2027-01-02", [[1, 2], [1, 3]])];
  it("só vale com a data explícita e o capítulo naquele dia", () => {
    expect(planDayFor(days, { bookId: 1, chapter: 1 })).toBeNull();
    expect(planDayFor(days, { bookId: 1, chapter: 1 }, { date: "2027-01-01" })?.date).toBe("2027-01-01");
    expect(planDayFor(days, { bookId: 1, chapter: 2 }, { date: "2027-01-02" })?.date).toBe("2027-01-02");
    expect(planDayFor(days, { bookId: 1, chapter: 1 }, { date: "2027-01-02" })).toBeNull();
    expect(planDayFor(days, { bookId: 1, chapter: 1 }, { free: true })).toBeNull();
  });
});

it("anterior e próximo atravessam os dias do plano", () => {
  const days = [day("2027-01-01", [[1, 1], [40, 1]]), day("2027-01-02", [[1, 2]])];
  expect(planStep(days, "2027-01-01", { bookId: 1, chapter: 1 }, 1)).toEqual({ bookId: 40, chapter: 1, date: "2027-01-01" });
  expect(planStep(days, "2027-01-01", { bookId: 40, chapter: 1 }, 1)).toEqual({ bookId: 1, chapter: 2, date: "2027-01-02" });
  expect(planStep(days, "2027-01-02", { bookId: 1, chapter: 2 }, -1)).toEqual({ bookId: 40, chapter: 1, date: "2027-01-01" });
  expect(planStep(days, "2027-01-02", { bookId: 1, chapter: 2 }, 1)).toBeNull();
});

it("adianta para o próximo dia pendente", () => {
  const days = [day("2027-01-01", [[1, 1]]), day("2027-01-02", [[1, 2]], true), day("2027-01-03", [[1, 3]])];
  expect(nextPlanDay(days, "2027-01-01")?.date).toBe("2027-01-03");
  expect(nextPlanDay(days, "2027-01-03")).toBeNull();
});

it("atravessa livros e para nas pontas", () => {
  const books = [{ id: 1, name: "Gênesis", chapters: 50 }, { id: 2, name: "Êxodo", chapters: 40 }];
  expect(neighbor(books, { bookId: 1, chapter: 50 }, 1)).toEqual({ bookId: 2, chapter: 1 });
  expect(neighbor(books, { bookId: 2, chapter: 1 }, -1)).toEqual({ bookId: 1, chapter: 50 });
  expect(neighbor(books, { bookId: 1, chapter: 1 }, -1)).toBeNull();
  expect(neighbor(books, { bookId: 2, chapter: 40 }, 1)).toBeNull();
});

it("monta o link do leitor e as referências", () => {
  expect(readerHref({ bookId: 1, chapter: 2 })).toBe("/biblia/ler/1/2");
  expect(readerHref({ bookId: 1, chapter: 2, edition: "NVI", free: true, verse: 3 })).toBe("/biblia/ler/1/2?ed=NVI&modo=livre&versiculo=3");
  expect(formatVerseRanges([5, 1, 2, 3])).toBe("1-3,5");
});

it("distingue deslize de rolagem", () => {
  expect(chapterSwipe({ dx: -80, dy: 10 })).toBe(1);
  expect(chapterSwipe({ dx: 80, dy: 10 })).toBe(-1);
  expect(chapterSwipe({ dx: 80, dy: 70 })).toBeNull();
  expect(stageSwipe({ dx: 0, dy: -40 }, -0.2)).toBeNull();
  expect(stageSwipe({ dx: 0, dy: -40 }, -0.6)).toBe(1);
  expect(stageSwipe({ dx: 5, dy: 90 }, 0.1)).toBe(-1);
});

it("troca de etapa só ao arrastar além da borda do texto", () => {
  const top = { top: true, end: false }, middle = { top: false, end: false }, end = { top: false, end: true };
  expect(edgeFling(end, end, -0.6)).toBe(1);
  expect(edgeFling(top, top, 0.6)).toBe(-1);
  expect(edgeFling(middle, end, -2)).toBeNull();
  expect(edgeFling(end, middle, 0.6)).toBeNull();
  expect(edgeFling(top, middle, -0.6)).toBeNull();
  expect(edgeFling(end, end, -0.1)).toBeNull();
});

it("lê o token do QR de presença e recusa outros códigos", () => {
  const token = "abcDEF_1234567890-xyz";
  expect(extractCheckinToken(`https://app.exemplo/ebd/presenca/${token}?x=1`)).toBe(token);
  expect(extractCheckinToken(` ${token} `)).toBe(token);
  expect(extractCheckinToken("https://exemplo.com/outro")).toBeNull();
});

it("agenda lembretes só de dias pendentes e futuros, no horário de Brasília", () => {
  const days = [day("2027-01-01", [[1, 1]]), day("2027-01-02", [[1, 2]], true), day("2027-01-03", [[1, 3]]), day("2027-01-04", [[1, 4]])];
  const list = upcomingReminders(days, "07:00", new Date("2027-01-01T10:00:00Z"), 1);
  expect(list.map((r) => r.at.toISOString())).toEqual(["2027-01-03T10:00:00.000Z"]);
});
