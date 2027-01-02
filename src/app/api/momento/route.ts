import { NextRequest } from "next/server";
import { json, readJson, route } from "@/lib/http";
import { todayInCampaignTz } from "@/lib/dates";
import { requireApiUser } from "@/modules/accounts/guards";
import { getMoment, listMoments, saveMoment } from "@/modules/momento/service";
import { momentSaveSchema } from "@/modules/momento/validation";

export const GET = route(async (req: NextRequest) => {
  const user = await requireApiUser();
  const date = req.nextUrl.searchParams.get("date");
  return date ? json({ entry: await getMoment(user.id, date), today: todayInCampaignTz() }) : json({ entries: await listMoments(user.id), today: todayInCampaignTz() });
});

export const PUT = route(async (req: NextRequest) => {
  const user = await requireApiUser();
  return json({ entry: await saveMoment(user.id, momentSaveSchema.parse(await readJson(req))) });
});
