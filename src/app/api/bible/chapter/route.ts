import { NextRequest } from "next/server";
import { z } from "zod";
import { json, route } from "@/lib/http";
import { requireApiUser } from "@/modules/accounts/guards";
import { getChapter } from "@/modules/bible/service";

const query = z.object({
  edition: z.string().trim().min(1).max(20),
  book: z.coerce.number().int().min(1).max(66),
  chapter: z.coerce.number().int().min(1).max(150),
});

// O texto bíblico licenciado só é entregue a membros autenticados.
export const GET = route(async (req: NextRequest) => {
  await requireApiUser();
  const q = query.parse(Object.fromEntries(req.nextUrl.searchParams));
  return json(await getChapter(q.edition, q.book, q.chapter));
});
