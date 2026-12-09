// Cânone protestante de 66 livros. `id` segue a ordem canônica (1–66), a mesma numeração
// usada pelo provedor Bolls e pelo Church; `osis` é o código usado nos planos de leitura.
// Metadados estáticos do catálogo — não são texto bíblico.

export type Testament = "AT" | "NT";

export interface BibleBook {
  id: number;
  osis: string;
  name: string;
  testament: Testament;
  chapters: number;
}

// [osis, nome pt-BR, nº de capítulos]
const RAW: [string, string, number][] = [
  ["Gen", "Gênesis", 50], ["Exod", "Êxodo", 40], ["Lev", "Levítico", 27], ["Num", "Números", 36],
  ["Deut", "Deuteronômio", 34], ["Josh", "Josué", 24], ["Judg", "Juízes", 21], ["Ruth", "Rute", 4],
  ["1Sam", "1 Samuel", 31], ["2Sam", "2 Samuel", 24], ["1Kgs", "1 Reis", 22], ["2Kgs", "2 Reis", 25],
  ["1Chr", "1 Crônicas", 29], ["2Chr", "2 Crônicas", 36], ["Ezra", "Esdras", 10], ["Neh", "Neemias", 13],
  ["Esth", "Ester", 10], ["Job", "Jó", 42], ["Ps", "Salmos", 150], ["Prov", "Provérbios", 31],
  ["Eccl", "Eclesiastes", 12], ["Song", "Cantares", 8], ["Isa", "Isaías", 66], ["Jer", "Jeremias", 52],
  ["Lam", "Lamentações", 5], ["Ezek", "Ezequiel", 48], ["Dan", "Daniel", 12], ["Hos", "Oseias", 14],
  ["Joel", "Joel", 3], ["Amos", "Amós", 9], ["Obad", "Obadias", 1], ["Jonah", "Jonas", 4],
  ["Mic", "Miqueias", 7], ["Nah", "Naum", 3], ["Hab", "Habacuque", 3], ["Zeph", "Sofonias", 3],
  ["Hag", "Ageu", 2], ["Zech", "Zacarias", 14], ["Mal", "Malaquias", 4],
  ["Matt", "Mateus", 28], ["Mark", "Marcos", 16], ["Luke", "Lucas", 24], ["John", "João", 21],
  ["Acts", "Atos", 28], ["Rom", "Romanos", 16], ["1Cor", "1 Coríntios", 16], ["2Cor", "2 Coríntios", 13],
  ["Gal", "Gálatas", 6], ["Eph", "Efésios", 6], ["Phil", "Filipenses", 4], ["Col", "Colossenses", 4],
  ["1Thess", "1 Tessalonicenses", 5], ["2Thess", "2 Tessalonicenses", 3], ["1Tim", "1 Timóteo", 6],
  ["2Tim", "2 Timóteo", 4], ["Titus", "Tito", 3], ["Phlm", "Filemom", 1], ["Heb", "Hebreus", 13],
  ["Jas", "Tiago", 5], ["1Pet", "1 Pedro", 5], ["2Pet", "2 Pedro", 3], ["1John", "1 João", 5],
  ["2John", "2 João", 1], ["3John", "3 João", 1], ["Jude", "Judas", 1], ["Rev", "Apocalipse", 22],
];

export const BOOKS: readonly BibleBook[] = RAW.map(([osis, name, chapters], i) => ({
  id: i + 1,
  osis,
  name,
  chapters,
  testament: i < 39 ? "AT" : "NT",
}));

const byId = new Map(BOOKS.map((b) => [b.id, b]));
const byOsis = new Map(BOOKS.map((b) => [b.osis.toLowerCase(), b]));

export const getBookById = (id: number): BibleBook | undefined => byId.get(id);
export const getBookByOsis = (osis: string): BibleBook | undefined => byOsis.get(osis.toLowerCase());

export function isValidChapter(bookId: number, chapter: number): boolean {
  const book = byId.get(bookId);
  return !!book && Number.isInteger(chapter) && chapter >= 1 && chapter <= book.chapters;
}

export const strip = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

// Nome em pt-BR sem acento → livro. Inclui apelidos usuais.
const byName = new Map<string, BibleBook>();
for (const b of BOOKS) byName.set(strip(b.name), b);
const ALIASES: Record<string, string> = {
  genesis: "Gen", exodo: "Exod", levitico: "Lev", numeros: "Num", deuteronomio: "Deut",
  "cantares de salomao": "Song", canticos: "Song", "cantico dos canticos": "Song",
  salmo: "Ps", proverbio: "Prov", "atos dos apostolos": "Acts", joao: "John",
  "1 joao": "1John", "2 joao": "2John", "3 joao": "3John",
};
for (const [alias, osis] of Object.entries(ALIASES)) {
  const book = byOsis.get(osis.toLowerCase());
  if (book) byName.set(alias, book);
}

export interface ChapterRef {
  bookId: number;
  chapter: number;
}

/**
 * Interpreta uma linha como "Gênesis 5", "Gênesis 5–6" ou "1 Samuel 3-4" em capítulos individuais.
 * Retorna null quando o livro ou os capítulos não existem.
 */
export function parseChapterLine(line: string): ChapterRef[] | null {
  const m = line.trim().match(/^(.+?)\s+(\d{1,3})(?:\s*[-–—]\s*(\d{1,3}))?$/);
  if (!m) return null;
  const book = byName.get(strip(m[1]));
  if (!book) return null;
  const start = Number(m[2]);
  const end = m[3] ? Number(m[3]) : start;
  if (end < start || end - start > 30) return null;
  const refs: ChapterRef[] = [];
  for (let c = start; c <= end; c++) {
    if (!isValidChapter(book.id, c)) return null;
    refs.push({ bookId: book.id, chapter: c });
  }
  return refs;
}

export const formatChapterRef = (bookId: number, chapter: number): string => {
  const book = byId.get(bookId);
  return `${book?.name ?? `Livro ${bookId}`} ${chapter}`;
};
