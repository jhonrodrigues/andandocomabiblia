import type { Metadata } from "next";
import { LinkButton, PageHead } from "@/components/ui/primitives";

export const metadata: Metadata = { title: "Check-in da EBD" };

export default function CheckinPage() {
  return (
    <>
      <PageHead title="Check-in da EBD" detail="Registre sua presença na aula." back="/ebd" />
      <section className="panel article">
        <h2>Aponte a câmera para o QR da aula</h2>
        <p>Abra a câmera do celular e mire no QR exibido pela equipe. Toque no link para abrir a confirmação do seu horário.</p>
        <div className="actions">
          <LinkButton href="/ebd/historico" kind="secondary">
            Ver meu histórico
          </LinkButton>
        </div>
      </section>
    </>
  );
}
