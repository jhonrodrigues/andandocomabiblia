import { describe, expect, it } from "vitest";
import { countPreparedLessons, earnedMedals } from "@/modules/medals/catalog";
import { computeOnTimeDates } from "@/modules/reading/progress-calc";

const days = ["2027-01-01", "2027-01-02", "2027-01-03", "2027-01-04"].map((date) => ({ date, chapters: [{ bookId: 1, chapter: 1 }] }));
const row = (date: string, readAt: string) => ({ date: new Date(`${date}T00:00:00Z`), bookId: 1, chapter: 1, readAt: new Date(readAt) });

describe("assiduidade", () => {
  it("vale no dia ou no seguinte (horário de Brasília); adiantado ou atrasado não", () => {
    const onTime = computeOnTimeDates(days, [
      row("2027-01-01", "2027-01-01T23:30:00-03:00"), // no dia, já 2/jan em UTC
      row("2027-01-02", "2027-01-03T20:00:00-03:00"), // no seguinte
      row("2027-01-03", "2027-01-05T08:00:00-03:00"), // atrasado
      row("2027-01-04", "2027-01-01T08:00:00-03:00"), // adiantado
    ]);
    expect([...onTime]).toEqual(["2027-01-01", "2027-01-02"]);
  });

  it("cada trilha libera os marcos atingidos", () => {
    expect(earnedMedals({ streak: 7, days: 1, ebd: 0, devotional: 6, study: 0, prepared: 0, challenge: 0 }).map((m) => m.key)).toEqual(["streak-3", "streak-7", "days-1"]);
  });

  it("anotar aulas da EBD libera a trilha de estudo", () => {
    expect(earnedMedals({ streak: 0, days: 0, ebd: 0, devotional: 0, study: 4, prepared: 1, challenge: 0 }).map((m) => m.key)).toEqual(["study-1", "study-4", "prepared-1"]);
  });

  it("aula preparada exige toda a semana do plano concluída", () => {
    const plan = ["2027-01-04", "2027-01-05", "2027-01-10", "2027-01-11"].map((date) => ({ date, complete: date !== "2027-01-11" }));
    expect(countPreparedLessons(["2027-01-10"], plan)).toBe(1);
    expect(countPreparedLessons(["2027-01-17"], plan)).toBe(0); // 11/jan pendente
    expect(countPreparedLessons(["2027-01-03"], plan)).toBe(0); // semana sem plano
    expect(countPreparedLessons([], plan)).toBe(0);
  });
});
