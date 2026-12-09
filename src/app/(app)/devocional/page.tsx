import type { Metadata } from "next";
import { Unavailable } from "@/components/ui/primitives";

export const metadata: Metadata = { title: "Devocional do dia" };

export default function Page() {
  return <Unavailable title="Devocional do dia" detail="Reflexão diária da campanha." back="/" what="O devocional do dia" note="O devocional diário será publicado pela equipe e aparecerá aqui." />;
}
