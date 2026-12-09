import { describe, expect, it, vi } from "vitest";
import { BollsCompatibleProvider } from "@/integrations/bible/bolls-provider";
import { BibleProviderError } from "@/integrations/bible/types";

const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });
const make = (fetchImpl: typeof fetch, extra: Partial<ConstructorParameters<typeof BollsCompatibleProvider>[0]> = {}) =>
  new BollsCompatibleProvider({
    id: "bolls-compatible", baseUrl: "https://exemplo.test/", token: "tok-secreto", authHeader: "Authorization",
    authScheme: "Bearer", timeoutMs: 500, simulated: false, fetchImpl, ...extra,
  });

// Respostas SIMULADAS e isoladas: nada aqui valida o provedor real.
describe("adaptador Bolls-compatível (respostas simuladas)", () => {
  it("monta URLs e envia o token configurado no cabeçalho", async () => {
    const f = vi.fn().mockResolvedValue(ok([{ verse: 1, text: "a" }]));
    await make(f as unknown as typeof fetch).getChapter("ARA", 1, 5);
    const [url, init] = f.mock.calls[0];
    expect(url).toBe("https://exemplo.test/get-chapter/ARA/1/5/");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer tok-secreto");
  });

  it("não envia cabeçalho de autenticação quando não há token", async () => {
    const f = vi.fn().mockResolvedValue(ok([]));
    await make(f as unknown as typeof fetch, { token: undefined }).getChapter("ARA", 1, 1);
    expect((f.mock.calls[0][1].headers as Record<string, string>).Authorization).toBeUndefined();
  });

  it("aceita esquema vazio (token puro) e cabeçalho customizado", async () => {
    const f = vi.fn().mockResolvedValue(ok([]));
    await make(f as unknown as typeof fetch, { authHeader: "X-Api-Key", authScheme: "" }).getChapter("ARA", 1, 1);
    expect((f.mock.calls[0][1].headers as Record<string, string>)["X-Api-Key"]).toBe("tok-secreto");
  });

  it("lista livros e converte formato", async () => {
    const f = vi.fn().mockResolvedValue(ok([{ bookid: 1, name: "Gênesis", chapters: 50, chronorder: 1 }]));
    expect(await make(f as unknown as typeof fetch).listBooks("ARA")).toEqual([{ providerBookId: 1, name: "Gênesis", chapters: 50 }]);
  });

  it.each([
    [401, "unauthorized"], [403, "unauthorized"], [404, "not_found"], [429, "rate_limited"], [500, "unavailable"],
  ])("traduz HTTP %i em %s sem vazar o token", async (status, code) => {
    const f = vi.fn().mockResolvedValue(new Response("tok-secreto", { status }));
    const err = await make(f as unknown as typeof fetch).getChapter("ARA", 1, 1).catch((e) => e);
    expect(err).toBeInstanceOf(BibleProviderError);
    expect(err.code).toBe(code);
    expect(err.message).not.toContain("tok-secreto");
    expect(err.message).not.toContain("exemplo.test");
  });

  it("rejeita formato inesperado", async () => {
    const f = vi.fn().mockResolvedValue(ok({ erro: true }));
    const err = await make(f as unknown as typeof fetch).getChapter("ARA", 1, 1).catch((e) => e);
    expect(err.code).toBe("invalid_response");
  });

  it("falha de rede vira 'unavailable' e demora vira 'timeout'", async () => {
    const net = vi.fn().mockRejectedValue(new TypeError("fetch failed"));
    expect((await make(net as unknown as typeof fetch).getChapter("ARA", 1, 1).catch((e) => e)).code).toBe("unavailable");
    const slow = vi.fn().mockImplementation((_u, init) => new Promise((_r, rej) => init.signal.addEventListener("abort", () => rej(Object.assign(new Error("a"), { name: "AbortError" })))));
    expect((await make(slow as unknown as typeof fetch, { timeoutMs: 20 }).getChapter("ARA", 1, 1).catch((e) => e)).code).toBe("timeout");
  });
});
