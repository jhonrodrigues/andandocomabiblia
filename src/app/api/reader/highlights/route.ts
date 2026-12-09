import { NextRequest } from "next/server";
import { z } from "zod";
import { json, readJson, route } from "@/lib/http";
import { requireApiUser } from "@/modules/accounts/guards";
import { clearHighlightSchema, clearHighlights, highlightSchema, listHighlights, setHighlights } from "@/modules/reading/personal";

const query = z.object({ bookId: z.coerce.number().int(), chapter: z.coerce.number().int() });

export const GET = route(async (req: NextRequest) => {
  const user = await requireApiUser();
  const q = query.parse(Object.fromEntries(req.nextUrl.searchParams));
  return json({ highlights: await listHighlights(user.id, q.bookId, q.chapter) });
});

export const PUT = route(async (req: NextRequest) => {
  const user = await requireApiUser();
  return json({ highlights: await setHighlights(user.id, highlightSchema.parse(await readJson(req))) });
});

export const DELETE = route(async (req: NextRequest) => {
  const user = await requireApiUser();
  return json({ highlights: await clearHighlights(user.id, clearHighlightSchema.parse(await readJson(req))) });
});
