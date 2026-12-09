import { NextRequest } from "next/server";
import { json, readJson, route } from "@/lib/http";
import { requireApiUser } from "@/modules/accounts/guards";
import { getPosition, positionSchema, savePosition } from "@/modules/reading/personal";

export const GET = route(async () => {
  const user = await requireApiUser();
  return json({ position: await getPosition(user.id) });
});

export const PUT = route(async (req: NextRequest) => {
  const user = await requireApiUser();
  await savePosition(user.id, positionSchema.parse(await readJson(req)));
  return json({ position: await getPosition(user.id) });
});
