import { readFile } from "node:fs/promises";
import path from "node:path";
import { BOOKS } from "@/modules/bible/canon";
import { BibleProviderError, type BibleProvider, type ProviderBook, type ProviderVerse } from "./types";

/** Edições com este prefixo no `sourceId` são lidas de `data/bible/`, sem API externa. */
export const LOCAL_PREFIX = "local:";

type LocalBook = { chapters: string[][] };

// shortcut: cada versão lida fica em memória (~10 MB); limitar se o servidor tiver pouca RAM.
const cache = new Map<string, Promise<LocalBook[]>>();

function load(sourceId: string): Promise<LocalBook[]> {
  const version = sourceId.slice(LOCAL_PREFIX.length);
  if (!/^[a-z0-9]+$/.test(version)) throw new BibleProviderError("not_found", "Texto não encontrado na fonte bíblica.");
  let books = cache.get(version);
  if (!books) {
    books = readFile(path.join(process.cwd(), "data", "bible", `${version}.json`), "utf8").then(
      (raw) => JSON.parse(raw) as LocalBook[],
      () => {
        cache.delete(version);
        throw new BibleProviderError("unavailable", "O texto desta edição não está disponível no servidor.");
      },
    );
    cache.set(version, books);
  }
  return books;
}

export const localProvider: BibleProvider = {
  id: "local",
  simulated: false,
  async listBooks(sourceId): Promise<ProviderBook[]> {
    const books = await load(sourceId);
    return books.map((b, i) => ({ providerBookId: i + 1, name: BOOKS[i].name, chapters: b.chapters.length }));
  },
  async getChapter(sourceId, providerBookId, chapter): Promise<ProviderVerse[]> {
    const verses = (await load(sourceId))[providerBookId - 1]?.chapters[chapter - 1];
    if (!verses) throw new BibleProviderError("not_found", "Texto não encontrado na fonte bíblica.");
    return verses.map((text, i) => ({ verse: i + 1, text }));
  },
};
