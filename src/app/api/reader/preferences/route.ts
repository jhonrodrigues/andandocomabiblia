import { NextRequest } from "next/server";
import { json, readJson, route } from "@/lib/http";
import { requireApiUser } from "@/modules/accounts/guards";
import { getPreference, preferenceSchema, savePreference } from "@/modules/reading/personal";

export const GET = route(async () => {
  const user = await requireApiUser();
  const p = await getPreference(user.id);
  return json({ editionCode: p?.editionCode ?? null, fontSize: p?.fontSize ?? 18 });
});

export const PUT = route(async (req: NextRequest) => {
  const user = await requireApiUser();
  const p = await savePreference(user.id, preferenceSchema.parse(await readJson(req)));
  return json({ editionCode: p.editionCode, fontSize: p.fontSize });
});
