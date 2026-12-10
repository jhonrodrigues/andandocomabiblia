// Memória transitória, limitada e segregada por pessoa; nunca grava texto no dispositivo.
const TTL = 60_000;
const LIMIT = 3;
const entries = new Map<string, { expires: number; value: Promise<unknown>; controller: AbortController }>();
let ownerId = "";

export function clearChapterMemory() {
  for (const entry of entries.values()) entry.controller.abort();
  entries.clear();
  ownerId = "";
}

export function loadChapterOnce<T>(owner: string, key: string, load: (signal: AbortSignal) => Promise<T>): Promise<T> {
  if (owner !== ownerId) { clearChapterMemory(); ownerId = owner; }
  const existing = entries.get(key);
  if (existing && existing.expires > Date.now()) {
    entries.delete(key);
    entries.set(key, existing);
    return existing.value as Promise<T>;
  }
  existing?.controller.abort();
  entries.delete(key);
  const controller = new AbortController();
  const value = Promise.resolve().then(() => load(controller.signal));
  const entry = { expires: Date.now() + TTL, value, controller };
  entries.set(key, entry);
  while (entries.size > LIMIT) {
    const oldest = entries.keys().next().value!;
    entries.get(oldest)?.controller.abort();
    entries.delete(oldest);
  }
  void value.catch(() => { if (entries.get(key) === entry) entries.delete(key); });
  return value;
}
