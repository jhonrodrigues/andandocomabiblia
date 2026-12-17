import { NextRequest } from "next/server";
import { z } from "zod";
import { json, readJson, route } from "@/lib/http";
import { requireApiUser } from "@/modules/accounts/guards";
import { getFreeRead, markFreeRead, unmarkFreeRead } from "@/modules/reading/free-reading";

const schema = z.object({ bookId: z.number().int().min(1).max(66), chapter: z.number().int().min(1).max(150) });

const query = z.object({ bookId: z.coerce.number().int(), chapter: z.coerce.number().int() });

export const GET = route(async (req: NextRequest) => {
  const user = await requireApiUser();
  const q = query.parse(Object.fromEntries(req.nextUrl.searchParams));
  return json({ read: await getFreeRead(user.id, q.bookId, q.chapter) });
});

export const PUT = route(async (req: NextRequest) => {
  const user = await requireApiUser();
  const { bookId, chapter } = schema.parse(await readJson(req));
  await markFreeRead(user.id, bookId, chapter);
  return json({ read: true });
});

export const DELETE = route(async (req: NextRequest) => {
  const user = await requireApiUser();
  const { bookId, chapter } = schema.parse(await readJson(req));
  await unmarkFreeRead(user.id, bookId, chapter);
  return json({ read: false });
});
