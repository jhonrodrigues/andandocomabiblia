import { afterEach, describe, expect, it, vi } from "vitest";
import { getBibleProvider, getBibleProviderStatus } from "@/integrations/bible";
import { ApiBibleProvider } from "@/integrations/bible/api-bible-provider";
import { resetEnvCache } from "@/lib/env";
import { normalizeVerseText } from "@/modules/bible/normalize";

const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });
const make = (f: unknown) => new ApiBibleProvider({ apiKey: "chave-secreta", timeoutMs: 500, fetchImpl: f as typeof fetch });
const SOURCE = "api.bible:afc24de218ef6e38-01";

const para = (style: string, ...items: unknown[]) => ({ name: "para", type: "tag", attrs: { style }, items });
const verse = (n: string) => ({ name: "verse", type: "tag", attrs: { number: n, style: "v", sid: `GEN 1:${n}` }, items: [{ text: n, type: "text" }] });
const text = (t: string, verseId?: string) => ({ text: t, type: "text", ...(verseId ? { attrs: { verseId, verseOrgIds: [verseId] } } : {}) });
const chapter = (...content: unknown[]) => ok({ data: { id: "GEN.1", content, copyright: " © Titular " }, meta: { fumsToken: "fums-1" } });

// Respostas SIMULADAS no formato da documentação: nada aqui valida a API real.
describe("adaptador API.Bible (respostas simuladas)", () => {
  it("pede o capítulo pelo código USFM, com a chave no cabeçalho e fora da URL", async () => {
    const f = vi.fn().mockImplementation(async () => chapter(para("p", verse("1"), text("a", "JHN.3.1"))));
    await make(f).getChapter(SOURCE, 43, 3);
    const [url, init] = f.mock.calls[0];
    expect(url).toContain("https://rest.api.bible/v1/bibles/afc24de218ef6e38-01/chapters/JHN.3?content-type=json");
    expect(url).not.toContain("chave-secreta");
    expect(init.headers["api-key"]).toBe("chave-secreta");
    expect(init.redirect).toBe("error");
  });

  it("separa versículos, une poesia e trechos com estilo e ignora títulos e notas", async () => {
    const f = vi.fn().mockResolvedValue(chapter(
      para("s1", text("A criação")),
      para("d", text("Salmo de Davi")),
      para("p", verse("1"), text("No princípio, o ", "GEN.1.1"), { name: "char", type: "tag", attrs: { style: "nd" }, items: [text("Senhor")] }, text(" criou.", "GEN.1.1"),
        { name: "note", type: "tag", attrs: { style: "f" }, items: [text("nota")] }, verse("2"), text("Primeira linha", "GEN.1.2")),
      para("s1", text("Outro título")),
      para("q1", text("segunda linha", "GEN.1.2")),
      para("p", verse("3-4"), text("Agrupado.", "GEN.1.3-GEN.1.4"), verse("5"), text("Fim.")),
    ));
    const r = await make(f).getChapter(SOURCE, 1, 1);
    expect(r.verses.map((v) => [v.verse, normalizeVerseText(v.text)])).toEqual([
      [1, "No princípio, o Senhor criou."], [2, "Primeira linha segunda linha"], [3, "Agrupado."], [5, "Fim."],
    ]);
    expect(r).toMatchObject({ copyright: "© Titular", fumsToken: "fums-1" });
  });

  it("lista só os 66 livros e não conta a introdução como capítulo", async () => {
    const f = vi.fn().mockResolvedValue(ok({ data: [
      { id: "GEN", name: "Gênesis", chapters: [{ number: "intro" }, { number: "1" }, { number: "2" }] },
      { id: "TOB", name: "Tobias", chapters: [{ number: "1" }] },
      { id: "REV", name: "Apocalipse", chapters: [{ number: "1" }] },
    ] }));
    expect(await make(f).listBooks(SOURCE)).toEqual([
      { providerBookId: 1, name: "Gênesis", chapters: 2 }, { providerBookId: 66, name: "Apocalipse", chapters: 1 },
    ]);
  });

  it.each([[401, "unauthorized"], [403, "unauthorized"], [404, "not_found"], [429, "rate_limited"], [500, "unavailable"]])("traduz HTTP %i em %s sem vazar a chave", async (status, code) => {
    const err = await make(vi.fn().mockResolvedValue(new Response("chave-secreta", { status }))).getChapter(SOURCE, 1, 1).catch((e) => e);
    expect(err.code).toBe(code);
    expect(err.message).not.toMatch(/chave-secreta|api\.bible/);
  });

  it("rejeita formato inesperado", async () => {
    await expect(make(vi.fn().mockResolvedValue(ok({ data: { content: "<p>html</p>" } }))).getChapter(SOURCE, 1, 1)).rejects.toMatchObject({ code: "invalid_response" });
  });
});

describe("escolha do provedor", () => {
  afterEach(() => { vi.unstubAllEnvs(); resetEnvCache(); });
  const set = (simulated: string, token: string) => { vi.stubEnv("BIBLE_API_SIMULATED", simulated); vi.stubEnv("BIBLE_API_TOKEN", token); resetEnvCache(); };

  it("só o token basta para ligar a API.Bible", () => {
    set("", "chave");
    expect(getBibleProvider(SOURCE).id).toBe("api.bible");
    expect(getBibleProviderStatus()).toMatchObject({ configured: true, provider: "api.bible", simulated: false });
  });

  it("sem token, avisa que falta configurar", () => {
    set("", "");
    expect(() => getBibleProvider(SOURCE)).toThrow(expect.objectContaining({ code: "not_configured" }));
    expect(getBibleProviderStatus().configured).toBe(false);
  });

  it("no modo simulado não fala com a API real", () => {
    set("true", "chave");
    expect(getBibleProvider(SOURCE)).toMatchObject({ id: "bolls-compatible", simulated: true });
  });
});

it("remove o espaço antes da pontuação sem mexer em reticências", () => {
  expect(normalizeVerseText("o Senhor . Disse : vai ...")).toBe("o Senhor. Disse: vai ...");
});
