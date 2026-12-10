import { describe, expect, it } from "vitest";
import sharp from "sharp";
import { normalizeVerseImage } from "@/modules/content/verse-image";

describe("imagem do versículo", () => {
  it("converte imagem válida para WebP sem metadados pessoais", async () => {
    const image = await sharp({ create: { width: 8, height: 8, channels: 3, background: "red" } }).png().toBuffer();
    const result = await normalizeVerseImage(`data:image/png;base64,${image.toString("base64")}`);
    expect(result).toMatch(/^data:image\/webp;base64,/);
    const decoded = Buffer.from(result.split(",")[1], "base64");
    expect((await sharp(decoded).metadata()).format).toBe("webp");
  });

  it("rejeita SVG, conteúdo inválido e dados excessivos", async () => {
    await expect(normalizeVerseImage("data:image/svg+xml;base64,PHN2Zz4=")).rejects.toThrow();
    await expect(normalizeVerseImage("data:image/png;base64,YWJj")).rejects.toThrow();
    await expect(normalizeVerseImage(`data:image/png;base64,${"A".repeat(3_000_000)}`)).rejects.toThrow();
  });
});
