import { beforeEach, describe, expect, it, vi } from "vitest";
import { clearChapterMemory, loadChapterOnce } from "@/components/reader/chapter-prefetch";

beforeEach(() => clearChapterMemory());

describe("pré-carregamento de capítulos", () => {
  it("reutiliza o capítulo já solicitado pela mesma pessoa", async () => {
    const load = vi.fn().mockResolvedValue({ reference: "João 4" });
    const first = loadChapterOnce("member-a", "ARA:43:4", load);
    const second = loadChapterOnce("member-a", "ARA:43:4", load);
    expect(await first).toEqual({ reference: "João 4" });
    expect(await second).toEqual({ reference: "João 4" });
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("não reutiliza conteúdo entre pessoas e permite tentar novamente após falha", async () => {
    const load = vi.fn().mockResolvedValueOnce("primeiro").mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce("recuperado");
    await loadChapterOnce("member-a", "chapter", load);
    await expect(loadChapterOnce("member-b", "chapter", load)).rejects.toThrow("offline");
    await expect(loadChapterOnce("member-b", "chapter", load)).resolves.toBe("recuperado");
  });

  it("cancela requisições antigas quando o limite de capítulos é excedido", async () => {
    let aborted = false;
    const pending = loadChapterOnce("member-a", "1", (signal) => new Promise((_resolve, reject) => {
      signal.addEventListener("abort", () => { aborted = true; reject(new Error("cancelado")); });
    })).catch(() => undefined);
    await Promise.resolve();
    await loadChapterOnce("member-a", "2", async () => "2");
    await loadChapterOnce("member-a", "3", async () => "3");
    await loadChapterOnce("member-a", "4", async () => "4");
    await pending;
    expect(aborted).toBe(true);
  });
});
