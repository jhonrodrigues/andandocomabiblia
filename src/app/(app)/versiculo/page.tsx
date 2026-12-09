import type { Metadata } from "next";
import { PageHead, Unavailable } from "@/components/ui/primitives";
import { VerseArt } from "@/components/ui/VerseArt";
import { campaignToday } from "@/lib/campaign";
import { requirePageUser } from "@/modules/accounts/guards";
import { getPublished } from "@/modules/content/service";

export const metadata: Metadata = { title: "Versículo do dia" };

export default async function VersePage() {
  await requirePageUser();
  const v = await getPublished(campaignToday(), "VERSE");
  if (!v) {
    return <Unavailable title="Versículo do dia" detail="Prepare a imagem para compartilhar." what="O versículo de hoje ainda não foi publicado" note="Assim que a equipe publicar, você poderá gerar a arte para feed e Stories." />;
  }
  return (
    <>
      <PageHead title="Versículo do dia" detail="Prepare a imagem para compartilhar." back="/" />
      <VerseArt reference={v.title} text={v.body} edition={v.edition} />
    </>
  );
}
