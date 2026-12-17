import { NextRequest } from "next/server";
import { z } from "zod";
import { forbidden, json, route } from "@/lib/http";
import { requireAdminApiUser } from "@/modules/accounts/guards";
import { can } from "@/modules/accounts/permissions";
import { getChapter } from "@/modules/bible/service";

const query = z.object({
  edition: z.string().trim().min(1).max(20),
  book: z.coerce.number().int().min(1).max(66),
  chapter: z.coerce.number().int().min(1).max(150),
});

/** Texto de um capítulo para quem prepara o conteúdo escolher o versículo. */
export const GET = route(async (req: NextRequest) => {
  const actor = await requireAdminApiUser();
  if (!can(actor.roles, "plan:manage") && !can(actor.roles, "content:write")) throw forbidden();
  const q = query.parse(Object.fromEntries(req.nextUrl.searchParams));
  return json({ verses: (await getChapter(q.edition, q.book, q.chapter)).verses });
});
