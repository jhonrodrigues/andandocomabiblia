import type { Metadata } from "next";
import { SavedVideos } from "@/components/video/SavedVideos";
import { PageHead } from "@/components/ui/primitives";
import { longDateWithWeekday } from "@/lib/dates";
import { requirePageUser } from "@/modules/accounts/guards";
import { listSavedVideos } from "@/modules/video/social";

export const metadata: Metadata = { title: "Vídeos salvos" };

export default async function SavedVideosPage() {
  const user = await requirePageUser();
  const items = (await listSavedVideos(user.id)).map((v) => ({ ...v, dateLabel: longDateWithWeekday(v.date) }));
  return (
    <>
      <PageHead title="Vídeos salvos" detail="Vídeos do dia que você guardou para rever." back="/perfil" />
      {items.length ? (
        <SavedVideos items={items} />
      ) : (
        <p className="empty">Toque no marcador, na lateral do vídeo do dia, para guardar um vídeo aqui.</p>
      )}
    </>
  );
}
