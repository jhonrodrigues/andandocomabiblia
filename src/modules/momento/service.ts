import "server-only";
import type { z } from "zod";
import { db } from "@/lib/db";
import { fromDateOnly, isDateOnly, toDateOnly, todayInCampaignTz } from "@/lib/dates";
import { badRequest, notFound } from "@/lib/http";
import { getBookById, isValidChapter } from "@/modules/bible/canon";
import { hasMomentContent, type momentSaveSchema, type momentVerseSchema } from "./validation";

const include = { verses: { orderBy: { createdAt: "asc" as const } } };
const dto = (entry: Awaited<ReturnType<typeof findMoment>> & {}) => ({ ...entry, date: toDateOnly(entry.date) });
const findMoment = (userId: string, date: string) => db.moment.findUnique({ where: { userId_date: { userId, date: fromDateOnly(date) } }, include });

export async function listMoments(userId: string) {
  const entries = await db.moment.findMany({ where: { userId }, orderBy: { date: "desc" }, include });
  return entries.filter(hasMomentContent).map(dto);
}

export async function getMoment(userId: string, date: string) {
  if (!isDateOnly(date) || date > todayInCampaignTz()) throw notFound("Momento");
  const entry = await findMoment(userId, date);
  return entry ? dto(entry) : null;
}

export async function saveMoment(userId: string, input: z.infer<typeof momentSaveSchema>) {
  const today = todayInCampaignTz();
  if (!isDateOnly(input.date) || input.date > today) throw notFound("Momento");
  const date = fromDateOnly(input.date);
  const text = { ...(input.title !== undefined ? { title: input.title } : {}), body: input.body, reflection1: input.reflection1, reflection2: input.reflection2, reflection3: input.reflection3 };
  if (input.date < today) {
    if (!await findMoment(userId, input.date)) throw notFound("Momento");
    return dto(await db.moment.update({ where: { userId_date: { userId, date } }, data: text, include }));
  }
  const entry = await db.moment.upsert({ where: { userId_date: { userId, date } }, create: { userId, date, ...text }, update: text, include });
  return dto(entry);
}

export async function addMomentVerse(userId: string, input: z.infer<typeof momentVerseSchema>) {
  if (!isValidChapter(input.bookId, input.chapter)) throw badRequest("Livro ou capítulo inválido.", "invalid_reference");
  const edition = await db.bibleEdition.findFirst({ where: { code: input.editionCode, isActive: true } });
  if (!edition) throw badRequest("Edição indisponível.", "edition_unavailable");
  const today = todayInCampaignTz();
  const date = fromDateOnly(today);
  const moment = await db.moment.upsert({ where: { userId_date: { userId, date } }, create: { userId, date }, update: {} });
  const { bookId, chapter, verse, verseText } = input;
  await db.momentVerse.upsert({
    where: { momentId_bookId_chapter_verse: { momentId: moment.id, bookId, chapter, verse } },
    create: { momentId: moment.id, bookId, chapter, verse, editionCode: edition.code, reference: `${getBookById(bookId)!.name} ${chapter}:${verse} (${edition.code})`, verseText },
    update: {},
  });
  const entry = await findMoment(userId, today);
  return entry ? dto(entry) : null;
}
