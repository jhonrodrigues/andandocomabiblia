import { NextRequest } from "next/server";
import { json, route } from "@/lib/http";
import { requireApiUser } from "@/modules/accounts/guards";
import { listPublishedLessons } from "@/modules/ebd/lessons";

export const GET = route(async (req: NextRequest) => {
  await requireApiUser();
  const { rows, pagination } = await listPublishedLessons(req.nextUrl.searchParams.get("pagina") ?? undefined);
  return json({ rows, page: pagination.page, pages: pagination.pages });
});
