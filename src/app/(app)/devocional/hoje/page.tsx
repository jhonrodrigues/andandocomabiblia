import type { Metadata } from "next";
import { Unavailable } from "@/components/ui/primitives";
import { DailyJourney } from "@/components/content/DailyJourney";
import { campaignToday } from "@/lib/campaign";
import { longDateWithWeekday } from "@/lib/dates";
import { requirePageUser } from "@/modules/accounts/guards";
import { getPublished } from "@/modules/content/service";
import { getSocialState } from "@/modules/video/social";

export const metadata: Metadata = { title: "Devocional de hoje" };

export default async function DailyJourneyPage() {
  const user = await requirePageUser();
  const date = campaignToday();
  const [verse, rawVideo, devotional, prayer] = await Promise.all([
    getPublished(date, "VERSE"), getPublished(date, "VIDEO"), getPublished(date, "DEVOTIONAL"), getPublished(date, "PRAYER"),
  ]);
  const source = rawVideo?.localVideoId ? { kind: "local" as const, id: rawVideo.localVideoId }
    : rawVideo?.videoId ? { kind: "youtube" as const, id: rawVideo.videoId } : null;
  const video = source && rawVideo ? { source, title: rawVideo.title, social: await getSocialState(user.id, date, date) } : null;
  if (!verse && !video && !devotional && !prayer) {
    return <Unavailable title="Devocional de hoje" detail={longDateWithWeekday(date)} what="O conteúdo de hoje ainda não foi publicado" note="Volte mais tarde." />;
  }
  return <DailyJourney verse={verse} video={video} devotional={devotional} prayer={prayer} date={date} dateLabel={longDateWithWeekday(date)} />;
}
