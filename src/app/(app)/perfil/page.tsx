import type { Metadata } from "next";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { PasswordForm } from "@/components/auth/PasswordForm";
import { ProfileForm } from "@/components/auth/ProfileForm";
import { PageHead, Tile } from "@/components/ui/primitives";
import { requirePageUser } from "@/modules/accounts/guards";

export const metadata: Metadata = { title: "Perfil" };

export default async function ProfilePage() {
  const user = await requirePageUser();
  return (
    <>
      <PageHead title="Meu perfil" detail="Gerencie suas preferências e seu acesso." back="/" />
      <ProfileForm name={user.name} />
      <div className="space">
        <PasswordForm />
      </div>
      <div className="stack space">
        <Tile href="/jornada" title="Minha jornada" detail="Leitura, presenças e conquistas" icon="chart" variant="row" />
        <Tile href="/biblia/salvos" title="Versículos salvos" detail="Seus versículos e notas" icon="save" variant="row" />
        <Tile href="/video/salvos" title="Vídeos salvos" detail="Vídeos do dia que você guardou" icon="play" variant="row" />
        <Tile href="/perfil/lembretes" title="Lembrete diário" detail="Escolha seu horário" icon="bell" variant="row" />
      </div>
      <div className="actions space">
        <LogoutButton />
      </div>
    </>
  );
}
