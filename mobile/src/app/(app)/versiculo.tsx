import { ApiScreen } from "@/components/Screen";
import { PageHead, Unavailable } from "@/components/ui";
import { VerseArt } from "@/components/VerseArt";
import { useApi } from "@/lib/api";
import type { Daily } from "@/lib/types";

export default function Verse() {
  return (
    <ApiScreen source={useApi<Daily>("/api/daily")}>
      {({ verse }) => verse ? <><PageHead title="Versículo do dia" detail="Prepare a imagem para compartilhar." /><VerseArt verse={verse} /></>
        : <Unavailable title="Versículo do dia" detail="Prepare a imagem para compartilhar." what="O versículo de hoje ainda não foi publicado" note="Assim que a equipe publicar, você poderá gerar a arte para feed e Stories." />}
    </ApiScreen>
  );
}
