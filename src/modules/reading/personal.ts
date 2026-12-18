import "server-only";
import { z } from "zod";
import { HighlightColor } from "@prisma/client";
import { db } from "@/lib/db";
import { badRequest, notFound } from "@/lib/http";
import { formatChapterRef, getBookById, isValidChapter } from "@/modules/bible/canon";
import { isDateOnly } from "@/lib/dates";

// Tudo aqui é filtrado por `userId` vindo da sessão: um membro nunca lê nem altera dados de outro.

export const HIGHLIGHT_COLORS = Object.values(HighlightColor);

const refSchema = z.object({
  bookId: z.number().int().min(1).max(66),
  chapter: z.number().int().min(1).max(150),
});
const verseNum = z.number().int().min(1).max(200);

function assertChapter(bookId: number, chapter: number) {
  if (!isValidChapter(bookId, chapter)) throw badRequest("Livro ou capítulo inválido.", "invalid_reference");
}

// ───────── Preferências e retomada ─────────

export const preferenceSchema = z.object({
  editionCode: z.string().trim().min(1).max(20).optional(),
  fontSize: z.number().int().min(14).max(32).optional(),
});

export async function getPreference(userId: string) {
  return db.readerPreference.findUnique({ where: { userId } });
}

export async function savePreference(userId: string, input: z.infer<typeof preferenceSchema>) {
  if (input.editionCode) {
    const ok = await db.bibleEdition.findFirst({ where: { code: input.editionCode, isActive: true } });
    if (!ok) throw badRequest("Edição indisponível.", "edition_unavailable");
  }
  return db.readerPreference.upsert({
    where: { userId },
    create: { userId, editionCode: input.editionCode ?? null, fontSize: input.fontSize ?? 18 },
    update: { ...(input.editionCode ? { editionCode: input.editionCode } : {}), ...(input.fontSize ? { fontSize: input.fontSize } : {}) },
  });
}

export const positionSchema = refSchema.extend({
  editionCode: z.string().trim().min(1).max(20).optional(),
  planDate: z.string().refine(isDateOnly).optional().nullable(),
});

export async function savePosition(userId: string, input: z.infer<typeof positionSchema>) {
  assertChapter(input.bookId, input.chapter);
  // A retomada é só da Bíblia; o plano retoma pelo primeiro capítulo pendente. Apps antigos ainda enviam o dia do plano.
  if (input.planDate) return;
  const data = { bookId: input.bookId, chapter: input.chapter, editionCode: input.editionCode ?? null, planDate: null };
  await db.readingPosition.upsert({ where: { userId }, create: { userId, ...data }, update: data });
}

export async function getPosition(userId: string) {
  const p = await db.readingPosition.findFirst({ where: { userId, planDate: null } });
  if (!p) return null;
  return {
    bookId: p.bookId,
    chapter: p.chapter,
    editionCode: p.editionCode,
    planDate: null, // os apps já instalados esperam o campo
    reference: formatChapterRef(p.bookId, p.chapter),
    updatedAt: p.updatedAt.toISOString(),
  };
}

// ───────── Destaques ─────────

export const highlightSchema = refSchema.extend({
  verses: z.array(verseNum).min(1).max(100),
  color: z.nativeEnum(HighlightColor),
});

export const clearHighlightSchema = refSchema.extend({ verses: z.array(verseNum).min(1).max(100) });

export async function listHighlights(userId: string, bookId: number, chapter: number) {
  assertChapter(bookId, chapter);
  const rows = await db.verseHighlight.findMany({
    where: { userId, bookId, chapter },
    orderBy: { verse: "asc" },
    select: { verse: true, color: true },
  });
  return rows;
}

export async function setHighlights(userId: string, input: z.infer<typeof highlightSchema>) {
  assertChapter(input.bookId, input.chapter);
  const verses = [...new Set(input.verses)];
  await db.$transaction(
    verses.map((verse) =>
      db.verseHighlight.upsert({
        where: { userId_bookId_chapter_verse: { userId, bookId: input.bookId, chapter: input.chapter, verse } },
        create: { userId, bookId: input.bookId, chapter: input.chapter, verse, color: input.color },
        update: { color: input.color },
      }),
    ),
  );
  return listHighlights(userId, input.bookId, input.chapter);
}

export async function clearHighlights(userId: string, input: z.infer<typeof clearHighlightSchema>) {
  assertChapter(input.bookId, input.chapter);
  await db.verseHighlight.deleteMany({
    where: { userId, bookId: input.bookId, chapter: input.chapter, verse: { in: input.verses } },
  });
  return listHighlights(userId, input.bookId, input.chapter);
}

// ───────── Salvos com nota ─────────

export const saveVerseSchema = refSchema.extend({
  verse: verseNum,
  editionCode: z.string().trim().min(1).max(20),
  verseText: z.string().trim().min(1).max(2000),
  note: z.string().trim().max(1000).optional().nullable(),
});

export const noteSchema = z.object({ note: z.string().trim().max(1000).nullable() });

const savedDTO = (s: {
  id: string; bookId: number; chapter: number; verse: number; editionCode: string; reference: string;
  verseText: string; note: string | null; createdAt: Date; updatedAt: Date;
}) => ({
  id: s.id,
  bookId: s.bookId,
  chapter: s.chapter,
  verse: s.verse,
  editionCode: s.editionCode,
  reference: s.reference,
  verseText: s.verseText,
  note: s.note,
  updatedAt: s.updatedAt.toISOString(),
});

export type SavedVerseDTO = ReturnType<typeof savedDTO>;

export async function saveVerse(userId: string, input: z.infer<typeof saveVerseSchema>) {
  assertChapter(input.bookId, input.chapter);
  const edition = await db.bibleEdition.findFirst({ where: { code: input.editionCode, isActive: true } });
  if (!edition) throw badRequest("Edição indisponível.", "edition_unavailable");
  const book = getBookById(input.bookId)!;
  const reference = `${book.name} ${input.chapter}:${input.verse} (${edition.code})`;
  const row = await db.savedVerse.upsert({
    where: { userId_bookId_chapter_verse: { userId, bookId: input.bookId, chapter: input.chapter, verse: input.verse } },
    create: {
      userId, bookId: input.bookId, chapter: input.chapter, verse: input.verse,
      editionCode: edition.code, reference, verseText: input.verseText, note: input.note || null,
    },
    update: { editionCode: edition.code, reference, verseText: input.verseText, note: input.note || null },
  });
  return savedDTO(row);
}

export async function updateSavedNote(userId: string, id: string, note: string | null) {
  const found = await db.savedVerse.findFirst({ where: { id, userId } });
  if (!found) throw notFound("Versículo salvo");
  return savedDTO(await db.savedVerse.update({ where: { id }, data: { note: note || null } }));
}

export async function removeSaved(userId: string, id: string) {
  const { count } = await db.savedVerse.deleteMany({ where: { id, userId } });
  if (count === 0) throw notFound("Versículo salvo");
}

export async function listSavedForChapter(userId: string, bookId: number, chapter: number) {
  assertChapter(bookId, chapter);
  const rows = await db.savedVerse.findMany({ where: { userId, bookId, chapter }, orderBy: { verse: "asc" } });
  return rows.map(savedDTO);
}

/** Salvos agrupados por livro, na ordem canônica. */
export async function listSavedGrouped(userId: string) {
  const rows = await db.savedVerse.findMany({
    where: { userId },
    orderBy: [{ bookId: "asc" }, { chapter: "asc" }, { verse: "asc" }],
  });
  const groups: { bookId: number; bookName: string; verses: SavedVerseDTO[] }[] = [];
  for (const r of rows) {
    let g = groups[groups.length - 1];
    if (!g || g.bookId !== r.bookId) {
      g = { bookId: r.bookId, bookName: getBookById(r.bookId)?.name ?? `Livro ${r.bookId}`, verses: [] };
      groups.push(g);
    }
    g.verses.push(savedDTO(r));
  }
  return groups;
}
