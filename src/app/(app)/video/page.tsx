import type { Metadata } from "next";
import { Unavailable } from "@/components/ui/primitives";
import { VideoPlayer } from "@/components/ui/VideoPlayer";
import { campaignToday } from "@/lib/campaign";
import { isDateOnly, longDateWithWeekday } from "@/lib/dates";
import { requirePageUser } from "@/modules/accounts/guards";
import { getPublished } from "@/modules/content/service";
import { getSocialState } from "@/modules/video/social";

export const metadata: Metadata = { title: "Vídeo do dia" };

export default async function VideoPage({ searchParams }: { searchParams: Promise<{ data?: string }> }) {
  const user = await requirePageUser();
  const today = campaignToday();
  const { data } = await searchParams;
  // Vídeos salvos e links compartilhados abrem pela data; datas futuras voltam ao dia de hoje.
  const date = data && isDateOnly(data) && data <= today ? data : today;
  const v = await getPublished(date, "VIDEO");
  if (!v?.videoId && !v?.localVideoId) {
    return <Unavailable title="Vídeo do dia" detail={longDateWithWeekday(date)} what="O vídeo de hoje ainda não foi publicado" note="Assim que a equipe publicar, o vídeo aparece aqui com player incorporado." />;
  }
  const social = await getSocialState(user.id, date, today);
  return (
    <VideoPlayer
      source={v.localVideoId ? { kind: "local", id: v.localVideoId } : { kind: "youtube", id: v.videoId! }}
      title={v.title}
      date={longDateWithWeekday(date)}
      dateIso={date}
      social={social}
    />
  );
}
