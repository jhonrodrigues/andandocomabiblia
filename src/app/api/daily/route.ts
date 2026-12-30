import { NextRequest } from "next/server";
import { z } from "zod";
import { campaignToday } from "@/lib/campaign";
import { isDateOnly } from "@/lib/dates";
import { json, route } from "@/lib/http";
import { requireApiUser } from "@/modules/accounts/guards";
import { getPublished } from "@/modules/content/service";
import { getSocialState } from "@/modules/video/social";

const query = z.object({ date: z.string().refine(isDateOnly, "Data inválida").optional() });

/** Conteúdo publicado do dia para o app. Como no site, data futura volta ao dia de hoje. */
export const GET = route(async (req: NextRequest) => {
  const user = await requireApiUser();
  const today = campaignToday();
  const q = query.parse(Object.fromEntries(req.nextUrl.searchParams));
  const date = q.date && q.date <= today ? q.date : today;
  const [verse, raw, devotional, prayer] = await Promise.all([
    getPublished(date, "VERSE"), getPublished(date, "VIDEO"), getPublished(date, "DEVOTIONAL"), getPublished(date, "PRAYER"),
  ]);
  const source = raw?.localVideoId ? { kind: "local" as const, id: raw.localVideoId } : raw?.videoId ? { kind: "youtube" as const, id: raw.videoId } : null;
  const video = raw && source ? { title: raw.title, source, social: await getSocialState(user.id, date, today) } : null;
  return json({ date, past: date < today, verse, video, devotional, prayer });
});
