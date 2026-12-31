import type { Metadata } from "next";
import { PageHead, Unavailable } from "@/components/ui/primitives";
import { DailyJourney } from "@/components/content/DailyJourney";
import { campaignToday } from "@/lib/campaign";
import { isDateOnly, longDateWithWeekday } from "@/lib/dates";
import { requirePageUser } from "@/modules/accounts/guards";
import { getPublished } from "@/modules/content/service";
import { getSocialState } from "@/modules/video/social";

export const metadata: Metadata = { title: "Devocional" };

export default async function DailyJourneyPage({ searchParams }: { searchParams: Promise<{ data?: string }> }) {
  const user = await requirePageUser();
  const today = campaignToday();
  const { data } = await searchParams;
  const date = data && isDateOnly(data) && data <= today ? data : today;
  const past = date < today;
  const [verse, rawVideo, devotional, prayer] = await Promise.all([
    getPublished(date, "VERSE"), getPublished(date, "VIDEO"), getPublished(date, "DEVOTIONAL"), getPublished(date, "PRAYER"),
  ]);
  const source = rawVideo?.localVideoId ? { kind: "local" as const, id: rawVideo.localVideoId }
    : rawVideo?.videoId ? { kind: "youtube" as const, id: rawVideo.videoId } : null;
  const video = source && rawVideo ? { source, title: rawVideo.title, social: await getSocialState(user.id, date, today) } : null;
  if (!verse && !video && !devotional && !prayer) {
    if (past) return <><PageHead title="Devocional" detail={longDateWithWeekday(date)} back="/devocional/anteriores" /><p className="empty">Não há devocional publicado neste dia.</p></>;
    return <Unavailable title="Devocional de hoje" detail={longDateWithWeekday(date)} what="O conteúdo de hoje ainda não foi publicado" note="Volte mais tarde." />;
  }
  const shareUrl = devotional ? new URL(`/devocional/compartilhado/${date}`, process.env.APP_URL || "http://localhost:3010").href : undefined;
  return <DailyJourney key={date} past={past} verse={verse} video={video} devotional={devotional} prayer={prayer} date={date} dateLabel={longDateWithWeekday(date)} shareUrl={shareUrl} />;
}
