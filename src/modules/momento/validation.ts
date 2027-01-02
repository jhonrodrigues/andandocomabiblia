import { z } from "zod";
import { isDateOnly } from "@/lib/dates";

const text = z.string().max(10000);
export const momentTextSchema = z.object({ body: text, reflection1: text, reflection2: text, reflection3: text });
export const momentSaveSchema = momentTextSchema.extend({ date: z.string().refine(isDateOnly), title: z.string().trim().max(120).optional() });
export const momentVerseSchema = z.object({
  bookId: z.number().int().min(1).max(66), chapter: z.number().int().min(1).max(150),
  verse: z.number().int().min(1).max(200), editionCode: z.string().trim().min(1).max(20),
  verseText: z.string().max(2000).refine((value) => !!value.trim()),
});
export function hasMomentContent(entry: { title?: string; body: string; reflection1: string; reflection2: string; reflection3: string; verses: unknown[] }) {
  return !!(entry.title?.trim() || entry.body.trim() || entry.reflection1.trim() || entry.reflection2.trim() || entry.reflection3.trim() || entry.verses.length);
}
