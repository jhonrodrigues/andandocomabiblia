import { describe, expect, it } from "vitest";
import { chapterSwipe } from "@/components/reader/swipe";

describe("gesto de capítulo", () => {
  it("arrasta à esquerda para próximo e à direita para anterior", () => {
    expect(chapterSwipe({ x: 260, y: 100 }, { x: 150, y: 110 })).toBe("next");
    expect(chapterSwipe({ x: 80, y: 100 }, { x: 190, y: 110 })).toBe("previous");
  });
  it("ignora movimento curto ou predominantemente vertical", () => {
    expect(chapterSwipe({ x: 100, y: 100 }, { x: 70, y: 100 })).toBeNull();
    expect(chapterSwipe({ x: 250, y: 100 }, { x: 180, y: 200 })).toBeNull();
  });
});
