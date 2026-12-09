import "server-only";
import { db } from "@/lib/db";
import { badRequest } from "@/lib/http";
import { isValidChapter } from "@/modules/bible/canon";

function validate(bookId: number, chapter: number) {
  if (!isValidChapter(bookId, chapter)) throw badRequest("Livro ou capítulo inválido.", "invalid_reference");
}

export async function getFreeRead(userId: string, bookId: number, chapter: number) {
  validate(bookId, chapter);
  return !!(await db.freeChapterRead.findUnique({ where: { userId_bookId_chapter: { userId, bookId, chapter } } }));
}

export async function markFreeRead(userId: string, bookId: number, chapter: number) {
  validate(bookId, chapter);
  await db.freeChapterRead.upsert({
    where: { userId_bookId_chapter: { userId, bookId, chapter } },
    create: { userId, bookId, chapter },
    update: {},
  });
}

export async function unmarkFreeRead(userId: string, bookId: number, chapter: number) {
  validate(bookId, chapter);
  await db.freeChapterRead.deleteMany({ where: { userId, bookId, chapter } });
}
