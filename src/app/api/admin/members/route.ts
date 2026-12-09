import { NextRequest } from "next/server";
import { json, route } from "@/lib/http";
import { campaignToday } from "@/lib/campaign";
import { requireApiCapability } from "@/modules/accounts/guards";
import { listMemberProgress, memberFilterSchema } from "@/modules/admin/members";

export const GET = route(async (req: NextRequest) => {
  await requireApiCapability("progress:read");
  const raw = Object.fromEntries(req.nextUrl.searchParams);
  const filter = memberFilterSchema.parse(raw);
  return json({ members: await listMemberProgress(filter, campaignToday()) });
});
