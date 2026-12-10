import { NextRequest } from "next/server";
import { json, readJson, route } from "@/lib/http";
import { requireApiUser } from "@/modules/accounts/guards";
import { saveSchema, setSave } from "@/modules/video/social";

export const PUT = route(async (req: NextRequest) => {
  const user = await requireApiUser();
  const { date, saved } = saveSchema.parse(await readJson(req));
  return json(await setSave(user.id, date, saved));
});
