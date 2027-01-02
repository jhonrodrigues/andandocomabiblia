import { NextRequest } from "next/server";
import { json, readJson, route } from "@/lib/http";
import { requireApiUser } from "@/modules/accounts/guards";
import { addMomentVerse } from "@/modules/momento/service";
import { momentVerseSchema } from "@/modules/momento/validation";

export const POST = route(async (req: NextRequest) => {
  const user = await requireApiUser();
  return json({ entry: await addMomentVerse(user.id, momentVerseSchema.parse(await readJson(req))) });
});
