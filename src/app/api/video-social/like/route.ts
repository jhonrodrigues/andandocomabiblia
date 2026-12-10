import { NextRequest } from "next/server";
import { json, readJson, route } from "@/lib/http";
import { requireApiUser } from "@/modules/accounts/guards";
import { likeSchema, setLike } from "@/modules/video/social";

export const PUT = route(async (req: NextRequest) => {
  const user = await requireApiUser();
  const { date, liked } = likeSchema.parse(await readJson(req));
  return json(await setLike(user.id, date, liked));
});
