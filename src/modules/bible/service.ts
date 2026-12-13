import "server-only";
import { db } from "@/lib/db";
import { getBibleProvider, BibleProviderError } from "@/integrations/bible";
import { BOOKS, getBookById, isValidChapter, type BibleBook } from "./canon";
import { normalizeVerseText } from "./normalize";

export class EditionUnavailableError extends Error {
  constructor(message = "Esta edição da Bíblia não está disponível.") {
    super(message);
    this.name = "EditionUnavailableError";
  }
}

export class InvalidReferenceError extends Error {
  constructor(message = "Livro ou capítulo inválido.") {
    super(message);
    this.name = "InvalidReferenceError";
  }
}

export interface EditionDTO {
  code: string;
  name: string;
  language: string;
  isDefault: boolean;
}

const toDTO = (e: { code: string; name: string; language: string; isDefault: boolean }): EditionDTO => ({
  code: e.code,
  name: e.name,
  language: e.language,
  isDefault: e.isDefault,
});

export async function listActiveEditions(): Promise<EditionDTO[]> {
  const rows = await db.bibleEdition.findMany({
    where: { isActive: true },
    orderBy: [{ isDefault: "desc" }, { code: "asc" }],
  });
  return rows.map(toDTO);
}

export async function getDefaultEdition(): Promise<EditionDTO | null> {
  const rows = await listActiveEditions();
  return rows.find((e) => e.isDefault) ?? rows[0] ?? null;
}

/** Edição pedida se estiver ativa; senão a preferida; senão a padrão. */
export async function resolveEdition(...candidates: (string | null | undefined)[]): Promise<EditionDTO | null> {
  const active = await listActiveEditions();
  for (const code of candidates) {
    const hit = code ? active.find((e) => e.code === code) : undefined;
    if (hit) return hit;
  }
  return active.find((e) => e.isDefault) ?? active[0] ?? null;
}

export function listBooks(): BibleBook[] {
  return [...BOOKS];
}

export interface ChapterDTO {
  edition: EditionDTO;
  book: { id: number; osis: string; name: string };
  chapter: number;
  reference: string;
  verses: { number: number; text: string }[];
  source: { provider: string; simulated: boolean; cached: boolean };
}

const CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000;

type CachedVerses = { verse: number; text: string }[];

function sanitize(raw: { verse: number; text: string }[]): CachedVerses {
  const seen = new Set<number>();
  const clean: CachedVerses = [];
  for (const v of raw) {
    if (seen.has(v.verse)) continue;
    seen.add(v.verse);
    const text = normalizeVerseText(v.text);
    if (text) clean.push({ verse: v.verse, text });
  }
  return clean.sort((a, b) => a.verse - b.verse);
}

export async function getChapter(editionCode: string, bookId: number, chapter: number): Promise<ChapterDTO> {
  if (!isValidChapter(bookId, chapter)) throw new InvalidReferenceError();
  const book = getBookById(bookId)!;
  // A edição precisa estar ativa mesmo quando houver cache.
  const edition = await db.bibleEdition.findFirst({ where: { code: editionCode, isActive: true } });
  if (!edition) throw new EditionUnavailableError();

  const provider = getBibleProvider(edition.sourceId); // lança not_configured quando não houver integração

  let verses: CachedVerses | null = null;
  let cached = false;
  // Texto simulado nunca entra nem sai do cache: ele não pode se passar por texto da API real.
  if (edition.cacheAllowed && !provider.simulated) {
    const hit = await db.bibleChapterCache.findUnique({
      where: {
        provider_sourceId_bookId_chapter: { provider: provider.id, sourceId: edition.sourceId, bookId, chapter },
      },
    });
    if (hit && Date.now() - hit.fetchedAt.getTime() < CACHE_TTL_MS) {
      verses = hit.content as CachedVerses;
      cached = true;
    }
  }

  if (!verses) {
    const raw = await provider.getChapter(edition.sourceId, bookId, chapter);
    verses = sanitize(raw);
    if (verses.length === 0) {
      throw new BibleProviderError("invalid_response", "A fonte bíblica não devolveu versículos para este capítulo.");
    }
    if (edition.cacheAllowed && !provider.simulated) {
      await db.bibleChapterCache
        .upsert({
          where: {
            provider_sourceId_bookId_chapter: { provider: provider.id, sourceId: edition.sourceId, bookId, chapter },
          },
          create: { provider: provider.id, sourceId: edition.sourceId, bookId, chapter, content: verses },
          update: { content: verses, fetchedAt: new Date() },
        })
        .catch(() => undefined); // falha de cache nunca derruba a leitura
    }
  }

  return {
    edition: toDTO(edition),
    book: { id: book.id, osis: book.osis, name: book.name },
    chapter,
    reference: `${book.name} ${chapter}`,
    verses: verses.map((v) => ({ number: v.verse, text: v.text })),
    source: { provider: provider.id, simulated: provider.simulated, cached },
  };
}
