# Portal administrativo separado

## Intenção

Separar a área de trabalho da equipe da experiência de leitura dos membros. Membro e equipe usam suas credenciais atuais e os mesmos dados; a administração passa a ter endereço, sessão, entrada, layout e navegação próprios.

## Decisões

- **Dois hosts, uma aplicação Next.js e um banco:** `APP_URL` serve o app do membro; `ADMIN_URL` serve o portal da equipe. EasyPanel continua com um serviço de aplicação e PostgreSQL.
- **Domínios no mesmo site registrável** (por exemplo `app.exemplo.org` e `admin.exemplo.org`), com HTTPS nos dois. O encaminhamento do proxy deve preservar o cabeçalho `Host` original. Não confiar em `X-Forwarded-Host` vindo de cliente.
- **Roteamento por host no `src/proxy.ts`:** as URLs limpas do portal são reescritas internamente às páginas administrativas existentes. As rotas e URLs do app continuam como estão. `APP_URL/admin/...` redireciona para a seção correspondente no host admin; `ADMIN_URL/entrar` é login do portal. O host admin não serve páginas de membro, e o host do app não serve APIs administrativas.
- **Layouts separados:** o layout do membro continua com a navegação Início/Bíblia/Planos/EBD/Perfil. No host admin, usar shell próprio: logo, identificação do portal, dashboard como página inicial, navegação persistente à esquerda no desktop e recolhível no celular.
- **Navegação real por seção:** Visão geral, Planos, Conteúdo diário, Comunidade, Versões, EBD, Aulas, Membros e Acessos são destinos navegáveis com URL direta e estado ativo; itens aparecem conforme capacidades do perfil.
- **Quadros alinhados:** cabeçalhos e painéis principais compartilham a mesma largura útil (até 1100 px). Os quadros da EBD ficam lado a lado quando há espaço para ambos; em telas estreitas, ficam empilhados.
- **Membros e Acessos:** as listas exibem 50 registros por página e mantêm a busca e os filtros ao navegar. Membros permite ordenar por nome ou data de cadastro antes de paginar. As APIs aceitam `pagina`; a de membros também aceita `ordem` (`name-asc`, `name-desc`, `recent`, `oldest`).
- **Visão geral:** apresenta totais, gráficos e ranking por dias ativos (com posições compartilhadas em caso de empate). O filtro começa em 30 dias e também oferece 7 dias e todo o histórico disponível até hoje. Faixas de conclusão e sequência mostram o estado atual do plano. O ranking nominal exige acesso ao progresso; as presenças exigem acesso à EBD.
- **Aulas:** professor (só as próprias aulas; sem dados de avaliação), equipe EBD (fila de aprovação dos horários atribuídos), coordenação e admin (escala). Professor sem outros perfis abre o portal direto em Aulas. Materiais ficam no volume persistente de `VIDEO_STORAGE_DIR`, em `ebd/` (o `npm run backup` cobre só o banco: copie esse volume à parte), e o upload (`/api/admin/ebd/materials/upload`) fica fora do proxy, como o de vídeo.
- **Preparar o dia:** `/conteudo/:data` (equipe) e `/meus-dias/:data` (pastor) abrem o mesmo editor em tela cheia, sem o menu do portal, na ordem da jornada do membro: versículo, vídeo, devocional, oração e revisão. Para o pastor, cada etapa libera a seguinte; a equipe navega livremente. O salvamento é automático. Os quatro itens são obrigatórios para enviar, aprovar ou publicar; só um dia que já estava no ar incompleto aceita correção parcial da equipe.
- **Data no lugar de agendamento:** publicar um dia futuro o deixa pronto, e o membro só o vê quando a data chega (inclusive o arquivo do vídeo pelo link direto). O editor não oferece mais "Agendar"; agendamentos já gravados continuam valendo e não são cancelados pelo salvamento automático.
- **Vídeo:** escolher o arquivo já envia. Enquanto é convertido, a pessoa segue nas outras etapas; o envio final espera o vídeo ficar pronto.
- **Pastores:** em Conteúdo diário, a equipe (`plan:manage`) atribui um pastor a cada data. O pastor vê só **Meus dias** (`/meus-dias`) e envia para aprovação. Aprovar publica o dia. Devolver exige observação: se a data ainda não chegou, o dia inteiro volta a rascunho; de hoje para trás, continua no ar. O membro vê o nome do autor no devocional e na oração.
- **Engajamento por conteúdo:** agrupa pela data da publicação. Mostra título e conclusões do devocional, além de curtidas, salvamentos, pessoas distintas que comentaram e total de comentários visíveis do vídeo. Datas que reutilizam o mesmo vídeo exibem os mesmos totais de interação.
- **Mesma identidade visual:** ativos, Funnel Display e paleta existentes. A arquitetura separa hierarquia e navegação, sem criar um tema de marca diferente.
- **Mesmas credenciais, sessões independentes:** senha/hash e registro de usuário são compartilhados. O app usa cookie host-only `acb_session`; o portal usa cookie host-only `acb_admin_session`. Não definir `Domain=.exemplo.org`, não compartilhar cookie entre subdomínios. Login do portal verifica `admin:access`; logout invalida somente sessão do portal.
- **Defesa por camadas:** Proxy resolve host e redireciona/reescreve; página/layout e APIs verificam sessão de admin e capacidade no servidor. A separação visual ou o host não substituem autorização.
- **EBD:** QR continua apontando para o host do app (`APP_URL`), permitindo que o membro já autenticado confirme dentro do app. O host admin não recebe rota pública de check-in.
- **Dados e domínio compartilhados:** plano publicado pelo portal fica visível imediatamente no app; não duplicar banco, API de domínio nem conteúdo.

## URLs previstas

| Host app | Host admin |
|---|---|
| `/` | `/` — dashboard |
| `/biblia`, `/plano`, `/ebd`, `/perfil` | `/entrar` — login separado |
| `/ebd/presenca/:token` — QR e confirmação; `/ebd/aula/:id`, `/ebd/aulas` | `/planos`, `/conteudo`, `/comunidade`, `/versoes` |
| `/admin` legado → redireciona ao portal | `/ebd`, `/ebd/:id`, `/ebd/relatorio`, `/aulas`, `/aulas/:id`, `/aulas/avaliacoes`, `/membros`, `/membros/:id`, `/acessos` |

## Configuração

Variáveis locais e produção: `APP_URL` e `ADMIN_URL`, incluindo esquema e domínio. Em desenvolvimento, usar hosts distintos que resolvam para localhost (por exemplo `localhost:3010` e `admin.localhost:3010`). No EasyPanel, apontar os dois domínios HTTPS para o mesmo serviço Next.js/porta 3010. PostgreSQL permanece um serviço separado. Não é necessário segundo deployment.

## Fora de escopo desta separação

Novo banco, novo serviço de aplicação, novas contas/credenciais, redefinição por e-mail, mudanças nos perfis ou nos fluxos editoriais existentes.

## Critérios de aceitação

1. `ADMIN_URL/` abre dashboard após login administrativo; membro sem capacidade não entra e usuário anônimo vê login do portal.
2. `APP_URL/` e as telas de membro mantêm navegação atual e não mostram links de administração.
3. `APP_URL/admin/...` redireciona para a seção correspondente em `ADMIN_URL`.
4. O cookie de sessão do membro não autentica no portal. Portal cria/encerra sessão separada com a mesma conta e senha; logout do portal preserva login do app.
5. Admin, conteúdo, coordenação e equipe EBD veem apenas seções autorizadas; APIs administrativas continuam autorizando cada ação no servidor.
6. Links internos do portal, páginas diretas, navegação responsiva e estados ativos funcionam sem voltar ao shell do membro.
7. QR administrativo gera link em `APP_URL`; membro já autenticado confirma no app sem novo login.
8. App, migrações e Docker permanecem num serviço e banco existentes; configuração ausente/falha de host não abre painel administrativo no domínio público.
# Migração para acesso pela carteirinha

1. Aplique a migração aditiva do portal. Mantenha `ADMIN_INPEACE_ONLY` desativado durante a transição. Use a chave e o proxy confiável já configurados para o app.
2. Cada integrante entra no portal com sua senha local, abre **Vincular cadastro da carteirinha** e confirma as duas credenciais. Em janela anônima, selecione **Cadastro da carteirinha**, entre e confira as permissões.
3. Depois que toda a equipe necessária estiver validada, configure `ADMIN_INPEACE_ONLY=true` no servidor e reinicie o serviço. Sessões locais antigas deixam de autenticar; sessões de membro continuam separadas.

Para habilitar uma nova pessoa da equipe, peça que entre no app pela carteirinha. Depois, em **Acessos → Perfis**, selecione os perfis e salve. Ao conceder acesso ao portal pela primeira vez, o sistema vincula a identidade já validada no app, sem usar o e-mail para associar contas.

Para corrigir ou revogar um vínculo existente, um administrador com `users:manage` pode usar `PUT /api/admin/users/{id}/identity` no host do portal, com sua sessão administrativa e requisição de mesma origem. Envie `{ "adminInpeaceId": "<id_inpeace verificado pela Lagoinha>" }` ou `null` no campo para revogar. Nunca deduza o identificador pelo e-mail. Se ninguém conseguir acessar, o operador do banco deve restaurar o vínculo de um administrador ativo com o `id_inpeace` verificado pela Lagoinha, revogar as sessões administrativas dessa conta na mesma transação e validar a entrada. Não é necessário reabrir o login local.
