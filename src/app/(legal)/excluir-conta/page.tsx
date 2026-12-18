import type { Metadata } from "next";
import Link from "next/link";
import { DeleteAccountForm } from "@/components/auth/DeleteAccountForm";
import { Contact } from "@/components/ui/Contact";
import { LinkButton, PageHead } from "@/components/ui/primitives";
import { getSessionUser } from "@/modules/accounts/session";

export const metadata: Metadata = { title: "Excluir conta" };

export default async function DeleteAccountPage() {
  const user = await getSessionUser();
  return (
    <>
      <PageHead title="Excluir conta" detail="Andando com a Bíblia · Lagoinha Alphaville" back={user ? "/perfil" : "/"} />
      <div className="panel legal">
        <h2>O que é apagado</h2>
        <p>Sua conta no app, leituras, destaques, versículos salvos, notas, conquistas, presenças e avaliações da EBD, curtidas, comentários e lembretes. A exclusão é imediata e não pode ser desfeita.</p>
        <h2>O que continua</h2>
        <p>Seu cadastro de membro da igreja (carteirinha) não é apagado. Para excluí-lo, <Contact />. Se você entrar de novo no app com esse cadastro, uma conta nova e vazia será criada.</p>
        <p>Veja também a <Link href="/privacidade">política de privacidade</Link>.</p>
      </div>
      {user ? (
        <DeleteAccountForm />
      ) : (
        <>
          <p className="space">Para confirmar que a conta é sua, entre com seu cadastro. No app, o caminho é Perfil → Excluir conta.</p>
          <div className="actions"><LinkButton href="/entrar?next=/excluir-conta">Entrar para excluir</LinkButton></div>
        </>
      )}
    </>
  );
}
