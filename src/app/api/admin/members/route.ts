import { NextRequest } from "next/server";
import { json, route } from "@/lib/http";
import { campaignToday } from "@/lib/campaign";
import { requireApiCapability } from "@/modules/accounts/guards";
import { listMemberProgressPage, memberFilterSchema } from "@/modules/admin/members";

export const GET = route(async (req: NextRequest) => {
  await requireApiCapability("progress:read");
  const raw = Object.fromEntries(req.nextUrl.searchParams);
  const filter = memberFilterSchema.parse(raw);
  const { rows: members, pagination } = await listMemberProgressPage(filter, campaignToday(), raw.pagina, raw.ordem);
  return json({ members, pagination });
});
