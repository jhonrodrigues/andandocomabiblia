import { api } from "./api";

export interface ChapterText { verses: { number: number; text: string }[]; source: { simulated: boolean }; copyright?: string | null }

// Capítulo aberto e vizinhos ficam em memória para o deslize ser imediato.
const MAX = 30;
const ready = new Map<string, ChapterText>();
const loading = new Map<string, Promise<ChapterText>>();
const keyOf = (edition: string, bookId: number, chapter: number) => `${edition}:${bookId}:${chapter}`;

export const cachedChapter = (edition: string, bookId: number, chapter: number) => ready.get(keyOf(edition, bookId, chapter)) ?? null;

export function loadChapter(edition: string, bookId: number, chapter: number) {
  const key = keyOf(edition, bookId, chapter);
  const known = ready.get(key);
  if (known) return Promise.resolve(known);
  const running = loading.get(key);
  if (running) return running;
  const request = api<ChapterText>(`/api/bible/chapter?edition=${encodeURIComponent(edition)}&book=${bookId}&chapter=${chapter}`)
    .then((data) => {
      ready.set(key, data);
      if (ready.size > MAX) ready.delete(ready.keys().next().value!);
      return data;
    })
    .finally(() => loading.delete(key));
  loading.set(key, request);
  return request;
}
