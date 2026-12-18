import type { Metadata } from "next";
import { LogoutButton } from "@/components/auth/LogoutButton";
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
      <p className="subtle space">Para alterar a senha do seu cadastro de membro, fale com a equipe da igreja.</p>
      <div className="stack space">
        <Tile href="/jornada" title="Minha jornada" detail="Leitura, presenças e conquistas" icon="chart" variant="row" />
        <Tile href="/biblia/salvos" title="Versículos salvos" detail="Seus versículos e notas" icon="save" variant="row" />
        <Tile href="/video/salvos" title="Vídeos salvos" detail="Vídeos do dia que você guardou" icon="play" variant="row" />
        <Tile href="/perfil/lembretes" title="Lembrete diário" detail="Escolha seu horário" icon="bell" variant="row" />
        <Tile href="/perfil/instalar" title="Instalar app" detail="Abra direto da tela inicial" icon="home" variant="row" />
        <Tile href="/perfil/bloqueados" title="Pessoas bloqueadas" detail="Comentários que você não vê" icon="people" variant="row" />
        <Tile href="/suporte" title="Suporte" detail="Ajuda, contato e regras dos comentários" icon="bell" variant="row" />
        <Tile href="/privacidade" title="Política de privacidade" detail="Como cuidamos dos seus dados" icon="book" variant="row" />
        <Tile href="/excluir-conta" title="Excluir conta" detail="Apagar sua conta e seus dados" icon="user" variant="row" />
      </div>
      <div className="actions space">
        <LogoutButton />
      </div>
    </>
  );
}
