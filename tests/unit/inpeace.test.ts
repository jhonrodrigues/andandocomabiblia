import { afterEach, describe, expect, it, vi } from "vitest";
import { loginInpeace } from "@/integrations/inpeace";

afterEach(() => vi.unstubAllGlobals());

describe("API InPeace", () => {
  it("envia credenciais ao servidor e retorna a identidade consultada", async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ access_token: "token", token_type: "bearer" }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ id_inpeace: "123", nome: "Maria", email: "maria@example.org", is_member: true, pessoa_id: null }), { status: 200 }));
    vi.stubGlobal("fetch", fetcher);
    const result = await loginInpeace("maria@example.org", "senha", "200.100.50.25", "ext_test");
    expect(result.id_inpeace).toBe("123");
    expect(result.pessoa_id).toBeNull();
    expect(fetcher.mock.calls[0][1].headers["X-Cliente-IP"]).toBe("200.100.50.25");
    expect(JSON.parse(fetcher.mock.calls[0][1].body)).toEqual({ email: "maria@example.org", senha: "senha" });
    expect(fetcher.mock.calls[1][1].headers.Authorization).toBe("Bearer token");
  });

  it("não trata indisponibilidade como senha incorreta", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 503 })));
    await expect(loginInpeace("maria@example.org", "senha", "200.100.50.25", "ext_test")).rejects.toMatchObject({ status: 503 });
  });

  it("preserva tempo de espera retornado pela API", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 429, headers: { "Retry-After": "45" } })));
    await expect(loginInpeace("maria@example.org", "senha", "200.100.50.25", "ext_test")).rejects.toMatchObject({ status: 429, retryAfter: "45" });
  });

  it("recusa identidade externa malformada", async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ access_token: "token" }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ email: "maria@example.org" }), { status: 200 }));
    vi.stubGlobal("fetch", fetcher);
    await expect(loginInpeace("maria@example.org", "senha", "200.100.50.25", "ext_test")).rejects.toMatchObject({ status: 503 });
  });
});
