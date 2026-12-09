import type { Metadata } from "next";
import { Unavailable } from "@/components/ui/primitives";

export const metadata: Metadata = { title: "Conquistas" };

export default function Page() {
  return <Unavailable title="Conquistas" detail="Celebre cada passo da sua caminhada." back="/jornada" what="Os marcos da jornada" note="Primeira leitura, sete dias seguidos e primeira presença na EBD serão reconhecidos aqui." />;
}
