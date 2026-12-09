import type { Metadata } from "next";
import { Unavailable } from "@/components/ui/primitives";

export const metadata: Metadata = { title: "Vídeo do dia" };

export default function Page() {
  return <Unavailable title="Vídeo do dia" detail="Uma mensagem para hoje." back="/" what="O vídeo do dia" note="O vídeo diário será publicado pela equipe da campanha e aparecerá aqui, com player incorporado." />;
}
