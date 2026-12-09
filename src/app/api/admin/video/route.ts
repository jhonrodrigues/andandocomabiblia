import { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { fromDateOnly, isDateOnly } from "@/lib/dates";
import { json, route } from "@/lib/http";
import { requireAdminApiCapability } from "@/modules/accounts/guards";

export const GET = route(async (req: NextRequest) => {
  await requireAdminApiCapability("plan:manage");
  const date = z.string().refine(isDateOnly).parse(req.nextUrl.searchParams.get("date"));
  const asset = await db.videoAsset.findFirst({ where: { date: fromDateOnly(date) }, orderBy: { createdAt: "desc" }, select: { id: true, status: true, error: true } });
  return json({ asset });
});
