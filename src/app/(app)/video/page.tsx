import type { Metadata } from "next";
import { Unavailable } from "@/components/ui/primitives";
import { VideoPlayer } from "@/components/ui/VideoPlayer";
import { campaignToday } from "@/lib/campaign";
import { longDateWithWeekday } from "@/lib/dates";
import { requirePageUser } from "@/modules/accounts/guards";
import { getPublished } from "@/modules/content/service";

export const metadata: Metadata = { title: "Vídeo do dia" };

export default async function VideoPage() {
  await requirePageUser();
  const today = campaignToday();
  const v = await getPublished(today, "VIDEO");
  if (!v?.videoId && !v?.localVideoId) {
    return <Unavailable title="Vídeo do dia" detail={longDateWithWeekday(today)} what="O vídeo de hoje ainda não foi publicado" note="Assim que a equipe publicar, o vídeo aparece aqui com player incorporado." />;
  }
  return (
    <VideoPlayer source={v.localVideoId ? { kind: "local", id: v.localVideoId } : { kind: "youtube", id: v.videoId! }} title={v.title} date={longDateWithWeekday(today)} />
  );
}
