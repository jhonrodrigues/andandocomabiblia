import { describe, expect, it } from "vitest";
import { parseByteRange, parseLocalVideoRef } from "@/modules/video/contracts";

describe("contrato de vídeo próprio", () => {
  it("aceita apenas referências locais opacas UUID", () => {
    expect(parseLocalVideoRef("local:123e4567-e89b-42d3-a456-426614174000")).toBe("123e4567-e89b-42d3-a456-426614174000");
    expect(parseLocalVideoRef("local:../../etc/passwd")).toBeNull();
    expect(parseLocalVideoRef("https://youtube.com/watch?v=123")).toBeNull();
  });
  it("valida requisições de faixa de bytes para reprodução e avanço", () => {
    expect(parseByteRange(null, 1000)).toEqual({ start: 0, end: 999, partial: false });
    expect(parseByteRange("bytes=100-199", 1000)).toEqual({ start: 100, end: 199, partial: true });
    expect(parseByteRange("bytes=900-", 1000)).toEqual({ start: 900, end: 999, partial: true });
    expect(parseByteRange("bytes=-50", 1000)).toEqual({ start: 950, end: 999, partial: true });
    expect(parseByteRange("bytes=1000-", 1000)).toBeNull();
    expect(parseByteRange("bytes=1-2,3-4", 1000)).toBeNull();
  });
});
