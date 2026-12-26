import type { Metadata } from "next";
import Link from "next/link";
import { Contact } from "@/components/ui/Contact";
import { PageHead } from "@/components/ui/primitives";

export const metadata: Metadata = { title: "Política de privacidade" };

export default function PrivacyPage() {
  return (
    <>
      <PageHead title="Política de privacidade" detail="Vale para o site e para os apps Andando com a Bíblia, da Lagoinha Alphaville. Atualizada em 26 de dezembro de 2026." />
      <div className="panel legal">
        <h2>Dados que guardamos</h2>
        <ul>
          <li><b>Conta:</b> nome, e-mail e o identificador do seu cadastro de membro.</li>
          <li><b>Leitura:</b> capítulos lidos, posição, preferências, devocionais concluídos, conquistas, destaques, versículos salvos e notas.</li>
          <li><b>EBD:</b> presenças, anotações, desafios concluídos e avaliações das aulas.</li>
          <li><b>Vídeos:</b> curtidas, vídeos salvos, comentários, denúncias e pessoas bloqueadas.</li>
          <li><b>Acesso:</b> sessões abertas e modelo do navegador ou aparelho. O endereço IP é usado para limitar tentativas de entrada e de cadastro.</li>
          <li><b>Lembretes:</b> horário escolhido e o endereço de notificação do navegador ou do aparelho.</li>
        </ul>
        <p>Por se tratar de um app de igreja, esses dados podem revelar sua convicção religiosa, que a LGPD trata como dado sensível.</p>

        <h2>Para que usamos</h2>
        <p>Para você entrar, acompanhar sua leitura, participar da EBD, receber lembretes e comentar os vídeos, e para proteger o app contra abusos. Não vendemos dados, não exibimos anúncios e não usamos ferramentas de rastreamento para publicidade.</p>

        <h2>Quem vê</h2>
        <ul>
          <li><b>Outros membros:</b> seus comentários, com o primeiro nome e a inicial do sobrenome.</li>
          <li><b>Equipe autorizada da igreja:</b> dados da conta, progresso de leitura, presenças, avaliações das aulas, comentários e denúncias, conforme a função de cada pessoa.</li>
          <li><b>Só você, dentro do app:</b> destaques, notas dos versículos e anotações das aulas.</li>
        </ul>

        <h2>Serviços de terceiros</h2>
        <ul>
          <li><b>Cadastro da Lagoinha (InPeace):</b> recebe seu e-mail, sua senha e seu endereço IP para conferir a entrada. No cadastro novo, recebe também nome, nascimento, sexo, CPF e celular. O Andando com a Bíblia não guarda sua senha nem seu CPF.</li>
          <li><b>YouTube:</b> alguns vídeos são exibidos pelo YouTube, que recebe dados do seu acesso conforme a política do Google.</li>
          <li><b>API.Bible:</b> fornece o texto da Bíblia. No site, o navegador informa a ela cada capítulo aberto, com identificadores aleatórios do navegador e da sessão e o endereço IP, sem seu nome nem e-mail. O app não envia esses dados.</li>
          <li><b>Hospedagem e notificações:</b> o provedor do servidor armazena os dados, e o serviço de notificações do seu navegador entrega as notificações do site. No app, os avisos passam pelo Expo e pelo serviço do Google (Android) ou da Apple (iPhone), que recebem o identificador de notificação do aparelho e o texto do aviso.</li>
        </ul>

        <h2>Permissões do aparelho</h2>
        <ul>
          <li><b>Câmera:</b> só para ler o QR de presença da EBD. A imagem não é enviada nem guardada.</li>
          <li><b>Fotos:</b> só para salvar a arte do versículo.</li>
          <li><b>Notificações:</b> só para os lembretes e avisos que você ativar.</li>
        </ul>

        <h2>Por quanto tempo</h2>
        <p>Enquanto sua conta existir. Ao excluí-la, os dados ligados a você são apagados do app na hora. Cópias de segurança podem mantê-los até serem substituídas. Registros internos de operação permanecem sem ligação com a sua conta.</p>

        <h2>Seus direitos</h2>
        <p>Você pode pedir acesso, correção, cópia ou exclusão dos seus dados e retirar seu consentimento. Você mesmo pode <Link href="/excluir-conta">excluir sua conta</Link>. Para os demais pedidos, inclusive sobre o cadastro de membro da igreja, <Contact />.</p>
      </div>
    </>
  );
}
