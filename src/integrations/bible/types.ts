export type BibleErrorCode =
  | "not_configured"
  | "unauthorized"
  | "not_found"
  | "rate_limited"
  | "timeout"
  | "unavailable"
  | "invalid_response";

/** Erro seguro para exibir ao membro: nunca carrega URL com credencial, cabeçalhos ou token. */
export class BibleProviderError extends Error {
  constructor(
    public readonly code: BibleErrorCode,
    message: string,
    public readonly status?: number,
  ) {
    super(message);
    this.name = "BibleProviderError";
  }
}

export interface ProviderBook {
  providerBookId: number;
  name: string;
  chapters: number;
}

export interface ProviderVerse {
  verse: number;
  text: string;
}

export interface ProviderChapter {
  verses: ProviderVerse[];
  /** Aviso de direitos que acompanha o texto. */
  copyright?: string | null;
  /** Comprovante de uso que o site devolve à API.Bible a cada leitura (FUMS). */
  fumsToken?: string | null;
}

export interface BibleProvider {
  /** Identificador do adaptador (ex.: "bolls-compatible"). */
  readonly id: string;
  /** true quando o servidor de texto é o fixture local de testes — nunca a API real. */
  readonly simulated: boolean;
  listBooks(sourceId: string): Promise<ProviderBook[]>;
  getChapter(sourceId: string, providerBookId: number, chapter: number): Promise<ProviderChapter>;
}

export interface ProviderStatus {
  configured: boolean;
  provider: string | null;
  simulated: boolean;
  baseUrlHost: string | null;
  authConfigured: boolean;
}
