import { describe, expect, it } from "vitest";
import { earnedMedals } from "@/modules/medals/catalog";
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
    expect(earnedMedals({ streak: 7, days: 1, ebd: 0, devotional: 6 }).map((m) => m.key)).toEqual(["streak-3", "streak-7", "days-1"]);
  });
});
