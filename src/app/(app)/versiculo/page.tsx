import type { Metadata } from "next";
import { Unavailable } from "@/components/ui/primitives";

export const metadata: Metadata = { title: "Versículo do dia" };

export default function Page() {
  return <Unavailable title="Versículo do dia" detail="Prepare a imagem para compartilhar." back="/" what="O versículo do dia e a arte compartilhável" note="A arte para feed e Stories será liberada junto com o versículo diário." />;
}
