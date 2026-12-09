import { z } from "zod";
import {
  BibleProviderError,
  type BibleProvider,
  type ProviderBook,
  type ProviderVerse,
} from "./types";

// Adaptador para o contrato "Bolls-compatível" observado no Church:
//   GET {base}/get-books/{edição}/                 → [{ bookid, name, chapters, ... }]
//   GET {base}/get-chapter/{edição}/{livro}/{cap}/ → [{ verse, text, ... }]
// ATENÇÃO: URL, autenticação e formatos do provedor validado pelo projeto ainda precisam ser
// confirmados com a configuração autorizada. Este adaptador só envia o token quando configurado.

const booksSchema = z.array(
  z.object({ bookid: z.number().int().positive(), name: z.string(), chapters: z.number().int().positive() }),
);
const chapterSchema = z.array(z.object({ verse: z.number().int().positive(), text: z.string() }));

export interface BollsProviderOptions {
  id: string;
  baseUrl: string;
  token?: string;
  authHeader: string;
  authScheme: string;
  timeoutMs: number;
  simulated: boolean;
  fetchImpl?: typeof fetch;
}

export class BollsCompatibleProvider implements BibleProvider {
  readonly id: string;
  readonly simulated: boolean;
  private readonly base: string;
  private readonly fetchImpl: typeof fetch;

  constructor(private readonly opts: BollsProviderOptions) {
    this.id = opts.id;
    this.simulated = opts.simulated;
    this.base = opts.baseUrl.replace(/\/+$/, "");
    this.fetchImpl = opts.fetchImpl ?? fetch;
  }

  private async request(path: string): Promise<unknown> {
    const headers: Record<string, string> = { Accept: "application/json" };
    if (this.opts.token) {
      headers[this.opts.authHeader] = this.opts.authScheme
        ? `${this.opts.authScheme} ${this.opts.token}`
        : this.opts.token;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.opts.timeoutMs);
    let res: Response;
    try {
      res = await this.fetchImpl(`${this.base}${path}`, { headers, signal: controller.signal, cache: "no-store" });
    } catch (err) {
      if ((err as Error)?.name === "AbortError") {
        throw new BibleProviderError("timeout", "A fonte bíblica demorou para responder.");
      }
      throw new BibleProviderError("unavailable", "Não foi possível falar com a fonte bíblica.");
    } finally {
      clearTimeout(timer);
    }
    if (res.status === 401 || res.status === 403) {
      throw new BibleProviderError("unauthorized", "A fonte bíblica recusou as credenciais configuradas.", res.status);
    }
    if (res.status === 404) throw new BibleProviderError("not_found", "Texto não encontrado na fonte bíblica.", 404);
    if (res.status === 429) throw new BibleProviderError("rate_limited", "A fonte bíblica está limitando as consultas.", 429);
    if (!res.ok) throw new BibleProviderError("unavailable", "A fonte bíblica está indisponível no momento.", res.status);
    try {
      return await res.json();
    } catch {
      throw new BibleProviderError("invalid_response", "A fonte bíblica devolveu uma resposta inválida.");
    }
  }

  async listBooks(sourceId: string): Promise<ProviderBook[]> {
    const data = await this.request(`/get-books/${encodeURIComponent(sourceId)}/`);
    const parsed = booksSchema.safeParse(data);
    if (!parsed.success) throw new BibleProviderError("invalid_response", "Lista de livros em formato inesperado.");
    return parsed.data.map((b) => ({ providerBookId: b.bookid, name: b.name, chapters: b.chapters }));
  }

  async getChapter(sourceId: string, providerBookId: number, chapter: number): Promise<ProviderVerse[]> {
    const data = await this.request(
      `/get-chapter/${encodeURIComponent(sourceId)}/${providerBookId}/${chapter}/`,
    );
    const parsed = chapterSchema.safeParse(data);
    if (!parsed.success) throw new BibleProviderError("invalid_response", "Capítulo em formato inesperado.");
    return parsed.data.map((v) => ({ verse: v.verse, text: v.text }));
  }
}
