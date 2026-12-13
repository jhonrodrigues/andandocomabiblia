import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { localProvider } from "@/integrations/bible/local-provider";
import { BOOKS } from "@/modules/bible/canon";
import { normalizeVerseText } from "@/modules/bible/normalize";

describe("Bíblia local", () => {
  it.each(readdirSync("data/bible").filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5)))("%s tem o cânone completo, sem versículo vazio ou com marcação", async (v) => {
    const books = await localProvider.listBooks(`local:${v}`);
    expect(books.map((b) => b.chapters)).toEqual(BOOKS.map((b) => b.chapters));
    for (const b of books) {
      for (let c = 1; c <= b.chapters; c++) {
        const verses = await localProvider.getChapter(`local:${v}`, b.providerBookId, c);
        expect(verses.length).toBeGreaterThan(0);
        for (const { text } of verses) expect(normalizeVerseText(text)).not.toMatch(/^$|[<>]|&#?\w+;/);
      }
    }
  });

  it("remove o espaço antes da pontuação sem mexer em reticências", () => {
    expect(normalizeVerseText("o Senhor . Disse : vai ...")).toBe("o Senhor. Disse: vai ...");
  });
});
