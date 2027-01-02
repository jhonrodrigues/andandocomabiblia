import { beforeEach, describe, expect, it, vi } from "vitest";

const { db } = vi.hoisted(() => ({ db: { moment: { findMany: vi.fn(), findUnique: vi.fn(), upsert: vi.fn(), update: vi.fn() }, momentVerse: { upsert: vi.fn() }, bibleEdition: { findFirst: vi.fn() } } }));
vi.mock("@/lib/db", () => ({ db }));
import { addMomentVerse, getMoment, listMoments, saveMoment } from "@/modules/momento/service";

const date = "2027-01-02";
const row = { id: "m1", userId: "a", date: new Date(`${date}T00:00:00Z`), body: "texto", reflection1: "", reflection2: "", reflection3: "", verses: [] };

beforeEach(() => { vi.resetAllMocks(); vi.useFakeTimers(); vi.setSystemTime(new Date("2027-01-02T15:00:00Z")); });

describe("isolamento e preservação de Meu Momento", () => {
  it("inclui no histórico um registro com apenas título", async () => {
    db.moment.findMany.mockResolvedValue([{ ...row, body: "", title: "Gratidão" }]);
    expect(await listMoments("a")).toMatchObject([{ date, title: "Gratidão" }]);
  });
  it("restringe leitura e histórico à conta e exclui entradas vazias", async () => {
    db.moment.findMany.mockResolvedValue([row, { ...row, body: "  " }]);
    db.moment.findUnique.mockResolvedValue(null);
    expect(await listMoments("a")).toHaveLength(1);
    expect(db.moment.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { userId: "a" }, orderBy: { date: "desc" } }));
    expect(await getMoment("b", date)).toBeNull();
    expect(db.moment.findUnique).toHaveBeenCalledWith(expect.objectContaining({ where: { userId_date: { userId: "b", date: row.date } } }));
  });
  it("edita dia anterior existente sem criar registros retroativos", async () => {
    vi.setSystemTime(new Date("2027-01-03T15:00:00Z"));
    db.moment.findUnique.mockResolvedValueOnce(row).mockResolvedValueOnce(null);
    db.moment.update.mockResolvedValue({ ...row, body: "revisto" });
    const input = { date, body: "revisto", reflection1: "", reflection2: "", reflection3: "" };
    expect(await saveMoment("a", input)).toMatchObject({ date, body: "revisto" });
    await expect(saveMoment("b", input)).rejects.toMatchObject({ status: 404 });
    expect(db.moment.upsert).not.toHaveBeenCalled();
  });
  it("não substitui versículos ao salvar texto", async () => {
    const input = { date, body: "texto", reflection1: "", reflection2: "", reflection3: "" };
    db.moment.upsert.mockResolvedValue(row);
    await saveMoment("a", input);
    expect(db.moment.upsert).toHaveBeenCalledWith(expect.objectContaining({ where: { userId_date: { userId: "a", date: row.date } }, update: { body: "texto", reflection1: "", reflection2: "", reflection3: "" } }));
  });
  it("adiciona sem substituir texto existente em versículo duplicado", async () => {
    db.bibleEdition.findFirst.mockResolvedValue({ code: "ARA" });
    db.moment.upsert.mockResolvedValue(row);
    db.moment.findUnique.mockResolvedValue(row);
    await addMomentVerse("a", { bookId: 1, chapter: 1, verse: 1, editionCode: "ARA", verseText: "texto" });
    expect(db.momentVerse.upsert).toHaveBeenCalledWith(expect.objectContaining({ where: { momentId_bookId_chapter_verse: { momentId: "m1", bookId: 1, chapter: 1, verse: 1 } }, update: {} }));
  });
});
