import type { Metadata } from "next";
import { CheckinScanner } from "@/components/ui/CheckinScanner";
import { LinkButton, PageHead } from "@/components/ui/primitives";

export const metadata: Metadata = { title: "Check-in da EBD" };

export default function CheckinPage() {
  return (
    <>
      <PageHead title="Check-in da EBD" detail="Registre sua presença na aula." back="/ebd" />
      <CheckinScanner />
      <div className="actions space">
        <LinkButton href="/ebd/historico" kind="secondary">
          Ver meu histórico
        </LinkButton>
      </div>
    </>
  );
}
