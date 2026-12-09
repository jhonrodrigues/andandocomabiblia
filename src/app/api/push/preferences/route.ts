import { NextRequest } from "next/server";
import { json, readJson, route } from "@/lib/http";
import { requireApiUser } from "@/modules/accounts/guards";
import { getPreference, preferenceSchema, savePreference } from "@/modules/push/service";

export const GET = route(async () => {
  const user = await requireApiUser();
  return json(await getPreference(user.id));
});

export const PUT = route(async (req: NextRequest) => {
  const user = await requireApiUser();
  await savePreference(user.id, preferenceSchema.parse(await readJson(req)));
  return json(await getPreference(user.id));
});
