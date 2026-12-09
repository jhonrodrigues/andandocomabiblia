import type { Metadata } from "next";
import { PageHead, Unavailable } from "@/components/ui/primitives";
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
  if (!v?.videoId) {
    return <Unavailable title="Vídeo do dia" detail={longDateWithWeekday(today)} what="O vídeo de hoje ainda não foi publicado" note="Assim que a equipe publicar, o vídeo aparece aqui com player incorporado." />;
  }
  return (
    <>
      <PageHead title="Vídeo do dia" detail={longDateWithWeekday(today)} back="/" />
      <VideoPlayer id={v.videoId} title={v.title} />
      <p className="heading space">{v.title}</p>
    </>
  );
}
