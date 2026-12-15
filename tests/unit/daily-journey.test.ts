import { describe, expect, it } from "vitest";
import { dailyJourneyKinds } from "@/modules/content/daily-journey";

describe("jornada diária", () => {
  it("mantém a ordem e omite conteúdos indisponíveis", () => {
    expect(dailyJourneyKinds({ verse: true, video: false, devotional: true, prayer: false })).toEqual(["verse", "devotional"]);
    expect(dailyJourneyKinds({ verse: false, video: true, devotional: true, prayer: false })).toEqual(["video", "devotional"]);
    expect(dailyJourneyKinds({ verse: true, video: true, devotional: true, prayer: true })).toEqual(["verse", "video", "devotional", "prayer"]);
    expect(dailyJourneyKinds({ verse: false, video: false, devotional: false, prayer: false })).toEqual([]);
  });
});
