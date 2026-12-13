import type { Metadata } from "next";
import { InstallSteps } from "@/components/ui/InstallSteps";
import { PageHead } from "@/components/ui/primitives";
import { requirePageUser } from "@/modules/accounts/guards";

export const metadata: Metadata = { title: "Instalar app" };

export default async function InstallPage() {
  await requirePageUser();
  return (
    <>
      <PageHead title="Instalar app" detail="Deixe o Andando com a Bíblia na sua tela inicial." back="/perfil" />
      <div className="panel">
        <InstallSteps />
      </div>
    </>
  );
}
