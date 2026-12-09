import { NextRequest } from "next/server";
import { json, route } from "@/lib/http";
import { campaignToday } from "@/lib/campaign";
import { requireApiCapability } from "@/modules/accounts/guards";
import { listMemberProgress } from "@/modules/admin/members";

export const GET = route(async (req: NextRequest) => {
  await requireApiCapability("progress:read");
  const q = req.nextUrl.searchParams.get("q") ?? "";
  return json({ members: await listMemberProgress(q, campaignToday()) });
});
