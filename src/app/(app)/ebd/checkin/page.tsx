import type { Metadata } from "next";
import { CheckinScanner } from "@/components/ui/CheckinScanner";
import { ebdCheckinStatus } from "@/modules/ebd/checkin-settings";
import { LinkButton, PageHead } from "@/components/ui/primitives";

export const metadata: Metadata = { title: "Check-in da EBD" };

export default async function CheckinPage() {
  const checkin = await ebdCheckinStatus();
  if (!checkin.enabled) return <PageHead title="Check-in da EBD" detail={checkin.message} back="/ebd" />;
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
