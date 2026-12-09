import type { Metadata } from "next";
import { PageHead } from "@/components/ui/primitives";
import { ReminderForm } from "@/components/ui/ReminderForm";
import { requirePageUser } from "@/modules/accounts/guards";
import { getPreference } from "@/modules/push/service";

export const metadata: Metadata = { title: "Lembrete diário" };

export default async function RemindersPage() {
  const user = await requirePageUser();
  return (
    <>
      <PageHead title="Lembrete diário" detail="Escolha um horário para fazer a leitura." back="/perfil" />
      <ReminderForm initial={await getPreference(user.id)} />
    </>
  );
}
