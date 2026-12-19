import type { Metadata } from "next";
import Link from "next/link";
import { Contact } from "@/components/ui/Contact";
import { PageHead } from "@/components/ui/primitives";

export const metadata: Metadata = { title: "Suporte" };

export default function SupportPage() {
  return (
    <>
      <PageHead title="Suporte" detail="Andando com a Bíblia · Lagoinha Alphaville" />
      <div className="panel legal">
        <h2>Fale com a gente</h2>
        <p>Para dúvidas, problemas no app ou pedidos sobre seus dados, <Contact />.</p>

        <h2>Dúvidas comuns</h2>
        <ul>
          <li><b>Como entro?</b> Use o e-mail e a senha do seu cadastro de membro, o mesmo da carteirinha. Se não tiver, <Link href="/cadastro">crie um cadastro</Link>.</li>
          <li><b>Esqueci a senha.</b> Peça uma nova em <Link href="/esqueci-senha">Esqueci minha senha</Link>.</li>
          <li><b>Como excluo minha conta?</b> Em Perfil → Excluir conta ou <Link href="/excluir-conta">nesta página</Link>.</li>
        </ul>

        <h2 id="biblia">Textos bíblicos</h2>
        <p>Textos fornecidos por <a href="https://api.bible">API.Bible</a> e usados com permissão. Todos os direitos reservados aos titulares. O aviso completo de cada edição aparece no fim do capítulo, no leitor.</p>
        <ul>
          <li><b>NVI</b> (Nova Versão Internacional): <a href="https://www.biblica.com">Biblica, Inc.</a></li>
          <li><b>NVT</b> (Nova Versão Transformadora): <a href="https://www.tyndale.com">Tyndale House Publishers</a></li>
          <li><b>ARA</b> (Almeida Revista e Atualizada): <a href="https://www.sbb.org.br">Sociedade Bíblica do Brasil</a></li>
        </ul>

        <h2 id="regras">Regras dos comentários</h2>
        <p>Ao comentar, você concorda com estas regras. Não há tolerância para conteúdo ofensivo nem para quem abusa de outras pessoas.</p>
        <ul>
          <li>Trate todos com respeito. Ofensa, ameaça, assédio, discriminação e conteúdo sexual ou violento não são permitidos.</li>
          <li>Não publique propaganda, golpes nem dados pessoais, seus ou de outras pessoas.</li>
          <li>Viu algo errado? Toque em Denunciar. A equipe revisa, e comentários com várias denúncias saem do ar até a revisão.</li>
          <li>Para não ver mais os comentários de alguém, toque em Bloquear.</li>
          <li>A equipe pode remover comentários e desativar contas que descumpram as regras.</li>
        </ul>
        <p>Veja também a <Link href="/privacidade">política de privacidade</Link>.</p>
      </div>
    </>
  );
}
