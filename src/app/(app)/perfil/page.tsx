import type { Metadata } from "next";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { PasswordForm } from "@/components/auth/PasswordForm";
import { ProfileForm } from "@/components/auth/ProfileForm";
import { PageHead, Tile } from "@/components/ui/primitives";
import { requirePageUser } from "@/modules/accounts/guards";
import { can } from "@/modules/accounts/permissions";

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
        <Tile href="/perfil/lembretes" title="Lembrete diário" detail="Escolha seu horário" icon="bell" variant="row" />
        {can(user.roles, "admin:access") ? (
          <Tile href="/admin" title="Painel administrativo" detail="Gerencie a campanha" icon="gear" variant="row" />
        ) : null}
      </div>
      <div className="actions space">
        <LogoutButton />
      </div>
    </>
  );
}
