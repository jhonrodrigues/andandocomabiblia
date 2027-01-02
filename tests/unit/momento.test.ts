import { describe, expect, it } from "vitest";
import { hasMomentContent, momentTextSchema, momentVerseSchema } from "@/modules/momento/validation";

describe("Meu Momento", () => {
  it("considera entradas apenas com espaços vazias, mas inclui reflexões e versículos", () => {
    expect(hasMomentContent({ body: "  ", reflection1: "", reflection2: "", reflection3: "", verses: [] })).toBe(false);
    expect(hasMomentContent({ body: "", reflection1: "gratidão", reflection2: "", reflection3: "", verses: [] })).toBe(true);
    expect(hasMomentContent({ body: "", reflection1: "", reflection2: "", reflection3: "", verses: [{}] })).toBe(true);
  });

  it("preserva espaços e quebras de linha do texto", () => {
    expect(momentTextSchema.parse({ body: "  oração\n", reflection1: "", reflection2: "", reflection3: "" }).body).toBe("  oração\n");
  });

  it("rejeita referência ou texto de versículo vazios", () => {
    expect(momentVerseSchema.safeParse({ bookId: 1, chapter: 1, verse: 1, editionCode: "ARA", verseText: " " }).success).toBe(false);
  });
});
