import { NextRequest } from "next/server";
import { z } from "zod";
import { json, readJson, route } from "@/lib/http";
import { requireApiUser } from "@/modules/accounts/guards";
import { addComment, commentSchema, dateInput, listComments } from "@/modules/video/social";

const query = z.object({ date: dateInput, before: z.string().datetime().optional() });

export const GET = route(async (req: NextRequest) => {
  const user = await requireApiUser();
  const q = query.parse(Object.fromEntries(req.nextUrl.searchParams));
  return json(await listComments(user.id, q.date, { before: q.before }));
});

export const POST = route(async (req: NextRequest) => {
  const user = await requireApiUser();
  const { date, body } = commentSchema.parse(await readJson(req));
  return json({ comment: await addComment(user.id, date, body) }, 201);
});
