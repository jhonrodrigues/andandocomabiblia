import { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { fromDateOnly, isDateOnly } from "@/lib/dates";
import { json, route } from "@/lib/http";
import { requireAdminApiUser } from "@/modules/accounts/guards";
import { assertVideoAccess } from "@/modules/content/pastors";

export const GET = route(async (req: NextRequest) => {
  const actor = await requireAdminApiUser();
  const date = z.string().refine(isDateOnly).parse(req.nextUrl.searchParams.get("date"));
  await assertVideoAccess(actor, date);
  const asset = await db.videoAsset.findFirst({ where: { date: fromDateOnly(date) }, orderBy: { createdAt: "desc" }, select: { id: true, status: true, error: true } });
  return json({ asset });
});
