import { NextRequest } from "next/server";
import { z } from "zod";
import { json, route } from "@/lib/http";
import { requireApiCapability } from "@/modules/accounts/guards";
import { searchRecipients } from "@/modules/push/broadcast";

export const GET = route(async (req: NextRequest) => {
  await requireApiCapability("plan:manage");
  const q = z.string().trim().min(2).max(60).parse(req.nextUrl.searchParams.get("q"));
  return json({ people: await searchRecipients(q) });
});
