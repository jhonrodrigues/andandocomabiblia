import { NextRequest } from "next/server";
import { z } from "zod";
import { json, readJson, route } from "@/lib/http";
import { requireApiUser } from "@/modules/accounts/guards";
import { listSavedForChapter, listSavedGrouped, saveVerse, saveVerseSchema } from "@/modules/reading/personal";

const query = z.object({ bookId: z.coerce.number().int(), chapter: z.coerce.number().int() });

export const GET = route(async (req: NextRequest) => {
  const user = await requireApiUser();
  const params = Object.fromEntries(req.nextUrl.searchParams);
  if (params.bookId) {
    const q = query.parse(params);
    return json({ saved: await listSavedForChapter(user.id, q.bookId, q.chapter) });
  }
  return json({ groups: await listSavedGrouped(user.id) });
});

export const POST = route(async (req: NextRequest) => {
  const user = await requireApiUser();
  return json({ saved: await saveVerse(user.id, saveVerseSchema.parse(await readJson(req))) }, 201);
});
