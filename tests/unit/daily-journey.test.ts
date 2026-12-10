import { describe, expect, it } from "vitest";
import { dailyJourneyKinds } from "@/modules/content/daily-journey";

describe("jornada diária", () => {
  it("mantém a ordem e omite conteúdos indisponíveis", () => {
    expect(dailyJourneyKinds({ verse: true, video: false, devotional: true })).toEqual(["verse", "devotional"]);
    expect(dailyJourneyKinds({ verse: false, video: true, devotional: true })).toEqual(["video", "devotional"]);
    expect(dailyJourneyKinds({ verse: false, video: false, devotional: false })).toEqual([]);
  });
});
