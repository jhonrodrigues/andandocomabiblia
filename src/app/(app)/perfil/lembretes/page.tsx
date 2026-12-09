import type { Metadata } from "next";
import { Unavailable } from "@/components/ui/primitives";

export const metadata: Metadata = { title: "Lembrete diário" };

export default function Page() {
  return (
    <Unavailable
      title="Lembrete diário"
      detail="Escolha um horário para fazer a leitura."
      back="/perfil"
      what="Lembretes de leitura"
      note="Os lembretes por notificação serão liberados em uma próxima etapa, com a permissão do seu navegador."
    />
  );
}
