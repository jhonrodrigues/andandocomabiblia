import { NextRequest } from "next/server";
import { json, route } from "@/lib/http";
import { requireApiCapability } from "@/modules/accounts/guards";
import { attendanceReport, reportQuerySchema } from "@/modules/ebd/service";

export const GET = route(async (req: NextRequest) => {
  const actor = await requireApiCapability("ebd:read");
  const q = reportQuerySchema.parse(Object.fromEntries(req.nextUrl.searchParams));
  return json(await attendanceReport(actor, q));
});
