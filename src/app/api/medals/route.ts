import { db } from "@/lib/db";
import { json, route } from "@/lib/http";
import { requireApiUser } from "@/modules/accounts/guards";
import { TRACKS } from "@/modules/medals/catalog";
import { syncMedals } from "@/modules/medals/service";

export const GET = route(async () => {
  const user = await requireApiUser();
  // Registra também o que foi feito antes de as medalhas existirem, como na página do site.
  const { counts } = await syncMedals(user.id);
  const earned = (await db.userMedal.findMany({ where: { userId: user.id }, select: { key: true } })).map((m) => m.key);
  return json({ tracks: TRACKS, counts, earned });
});
