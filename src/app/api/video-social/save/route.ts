import { NextRequest } from "next/server";
import { json, readJson, route } from "@/lib/http";
import { requireApiUser } from "@/modules/accounts/guards";
import { listSavedVideos, saveSchema, setSave } from "@/modules/video/social";

export const GET = route(async () => {
  const user = await requireApiUser();
  return json({ items: await listSavedVideos(user.id) });
});

export const PUT = route(async (req: NextRequest) => {
  const user = await requireApiUser();
  const { date, saved } = saveSchema.parse(await readJson(req));
  return json(await setSave(user.id, date, saved));
});
