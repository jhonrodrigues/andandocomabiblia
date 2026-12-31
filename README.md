# Andando com a Bíblia 2027 — app web

Next.js 16 (App Router) · TypeScript · PostgreSQL próprio · Prisma 6 · Docker Compose (banco local).
Kit de referência em `LEIA_PRIMEIRO.md`, `docs/` e `referencias/` (não editar). O visual vem de
`referencias/visual/Andando_com_a_Biblia_Prototipo.html`; o CSS do protótipo foi portado em `src/styles/prototype.css`
e as adaptações reais ficam em `src/styles/app.css`.

## Rodar localmente

```bash
cp .env.example .env          # preencha POSTGRES_PASSWORD, DATABASE_URL e as senhas SEED_* (segredos ficam fora do Git)
npm install                   # também roda prisma generate
npm run db:up                 # PostgreSQL em 127.0.0.1:${POSTGRES_PORT:-5433}
npm run db:migrate            # aplica as migrações (prisma migrate deploy)
npm run db:seed               # contas de desenvolvimento, edições ARA/NAA e plano (veja SEED_* no .env.example)
npm run bible:fixture         # servidor de TEXTO SIMULADO em :4010 (só se BIBLE_API_SIMULATED=true)
npm run dev                   # http://localhost:3010
```

Contas de desenvolvimento: e-mails e senhas vêm de `SEED_*` no `.env` (administrador, dois membros, coordenação). O seed recusa
`NODE_ENV=production`. Com `SEED_PUBLISH_PLAN=true` ele publica o plano 2027 completo de `src/modules/plans/data/calendario-2027.ts` (texto do folheto).
`CAMPAIGN_TODAY_OVERRIDE=2027-01-03` simula "hoje" fora de produção.

## Verificações

| Comando | O que faz |
| --- | --- |
| `npm run lint` / `npm run typecheck` | ESLint e TypeScript |
| `npm test` | Vitest: unidade + integração no PostgreSQL local (provedor bíblico e push sempre simulados) |
| `npm run test:e2e` | Playwright (Chromium, desktop e celular): publicação, leitura, EBD por QR, conteúdo diário, contas, push, permissões, acessibilidade (axe) |
| `npm run build` | Build de produção |
| `npm run bible:smoke [EDIÇÃO]` | Lista livros e abre Gênesis 1 no provedor configurado (sai com 2 se não configurado e 3 se for o fixture simulado). O painel tem o mesmo teste em **Versões → Testar conexão** |

## Produção (EasyPanel: 2 serviços)

1. **Postgres** com volume persistente. 2. **App** buildado pelo `Dockerfile` (porta 3010). Ao subir, o container roda `prisma migrate deploy`.
Variáveis do app: veja `.env.example` (`DATABASE_URL`, `APP_URL`, `ADMIN_URL`, `BIBLE_API_*`, `VAPID_*`, `CRON_SECRET`).
Configure **dois domínios HTTPS** apontando para o mesmo serviço e porta 3010: `APP_URL` para membros e `ADMIN_URL` para a equipe, por exemplo `https://app.exemplo.org` e `https://admin.exemplo.org`. O proxy de entrada deve preservar o cabeçalho `Host` original. O portal fica indisponível se `ADMIN_URL` estiver ausente, inválida ou igual a `APP_URL`.

### Entrada com InPeace

O cadastro de membro (`/cadastro`) e a recuperação de senha (`/esqueci-senha`) usam o mesmo segredo e proxy do login. A chave precisa ter permissão para `POST /cadastro`; o proxy deve permitir que a requisição aguarde até 90 segundos. O formulário exibe termos provisórios, a substituir pelo texto oficial quando disponível. O app não persiste CPF nem senha do cadastro. Após criar a conta, a pessoa confirma pelo e-mail e volta para entrar. Teste com respostas simuladas; não envie e-mails fictícios ao serviço real.

Configure `LAGOINHA_API_KEY` como segredo do servidor e aplique as migrações antes de habilitar a integração. Configure o proxy de entrada para **descartar qualquer `X-Real-IP` recebido do cliente e substituir pelo IP real**; impeça acesso direto à aplicação que contorne esse proxy. Só então defina `INPEACE_TRUST_REAL_IP=true`. Sem chave ou IP válido, a entrada de membros fica indisponível. O portal administrativo mantém login local separado. A migração encerra as sessões de membro anteriores; as sessões administrativas são preservadas.

O servidor autentica na API externa e cria uma sessão local; senha e token externo não são armazenados. O identificador `id_inpeace` é usado para reconhecer a conta, inclusive quando `pessoa_id` ainda não estiver disponível; este é preenchido em um login posterior. Uma conta local já existente com o mesmo e-mail não é vinculada automaticamente; a equipe deve resolver o conflito antes do primeiro acesso. A criação de contas respeita a configuração de cadastro aberto. Contas InPeace recebem apenas o perfil de membro na criação; o status de carteirinha da API não concede privilégios administrativos. Cadastro e recuperação de senha InPeace são feitos no próprio InPeace. O status 401 da API pode indicar credenciais ou chave inválidas; verifique a configuração se o problema afetar todos os usuários.

O portal usa sessão e login independentes; só perfis autorizados entram. Sessões do app não autenticam no portal. Links antigos `/admin/...` no host do app redirecionam ao portal. O QR da EBD sempre aponta para `APP_URL`. Verifique os dois domínios e o QR após configurar o ambiente; antes de migrar, retenha backup do banco e imagem anterior para reversão.

Localmente use `APP_URL=http://localhost:3010` e `ADMIN_URL=http://admin.localhost:3010`. Em produção não use HTTP, caminhos ou credenciais embutidas nessas URLs.

**Primeiro administrador** (banco vazio): no console do container do app,

```sh
ADMIN_EMAIL='voce@exemplo.com' ADMIN_PASSWORD='senha-provisoria' ADMIN_NAME='Seu Nome' node scripts/provision.cjs
```

Cria/atualiza o administrador, a edição ARA e o plano em rascunho; é idempotente (rodar de novo com outra senha troca a senha).
Depois, em **Planos → Carregar calendário 2027 → Publicar plano**. Não cria contas de desenvolvimento.

**Backup e restauração** (testados em round-trip local): `sh scripts/backup.sh arquivo.dump` e `sh scripts/restore.sh arquivo.dump`
(veja os cabeçalhos dos scripts; a restauração usa `--clean`, então aponte para um banco vazio ou de teste). Programe o backup
automático do Postgres pelo EasyPanel e guarde as cópias fora do servidor.

**Lembretes por push:** gere as chaves com `npm run push:keys`, configure `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` e
`CRON_SECRET`, e agende `POST /api/cron/push` a cada minuto com `Authorization: Bearer <CRON_SECRET>`. Alternativa com **uma** réplica:
`PUSH_SCHEDULER=true`. A entrega usa uma reserva por pessoa e dia, então não repete. Só funciona em HTTPS.
Avisos avulsos e programados: painel **Notificações** (Administrador e Conteúdo); o mesmo agendador envia os programados.
Cada aviso pode ir a todos, só Android ou só iPhone, e a pessoas específicas. Só recebe quem está com as notificações ligadas.
**Push nos apps:** avisos, EBD e medalhas saem pelo Expo Push; as credenciais FCM V1 e APNs ficam no EAS, não no servidor. O envio
ainda exige as chaves VAPID configuradas. O lembrete diário do app é agendado no próprio aparelho.

**Uma ou mais réplicas:** o limitador de tentativas fica no PostgreSQL (compartilhado). Use o agendador externo do push se escalar.

## API da Bíblia

**Edições ativas: NVI (padrão), NVT e ARA, pela [API.Bible](https://docs.api.bible).** A migração as cria; no servidor, basta definir
`BIBLE_API_TOKEN` com a chave do painel e reiniciar. Sem ela, o leitor avisa que a integração não está configurada.

- **Conferir:** `npm run bible:smoke` testa todas as edições ativas. No portal, **Testar conexão** testa só a edição padrão.
- **Código:** `src/integrations/bible/` (adaptador) e `src/modules/bible/` (regras). O `sourceId` é `api.bible:<bibleId>`. A chave nunca vai
  ao navegador, aos logs ou ao painel.
- **Outra edição:** libere-a no painel da API.Bible e cadastre-a em **Versões** com esse `sourceId`, uso confirmado e **cache liberado**.
- **Cota:** o plano gratuito tem 5.000 consultas por mês. Cada capítulo fica 30 dias no PostgreSQL, o máximo que a licença permite; sem o
  cache, a cota acaba rápido.
- **Exigências da licença:** o leitor mostra o aviso de direitos e o link da API.Bible, e o site registra cada capítulo aberto pelo script
  FUMS (`src/components/reader/fums.ts`). Os créditos públicos ficam em `/suporte#biblia`.
- **Limite:** versículos que a tradução agrupa ("3-4") aparecem no primeiro número.

Com `BIBLE_API_SIMULATED=true` o leitor usa o servidor de teste, avisa que o texto é simulado e nada entra no cache.

## Estrutura

```
prisma/                 schema, migrações, seed local
src/app/                rotas: (public) entrada, (app) membro e /admin, api/*
src/modules/            accounts, bible, plans, reading, ebd, content, push, admin, settings
src/integrations/bible/ provedor da API bíblica
src/components/         ui, shell, reader, plan, admin, auth
src/styles/             prototype.css (portado do protótipo) e app.css
scripts/                provision.cjs, backup/restore, fixture e smoke da Bíblia
tests/                  unit, integration, e2e
```

Segurança: sessão por cookie httpOnly com token opaco (hash SHA-256 no banco), `scrypt` para senhas, verificação de origem em
mutações, limitação de tentativas (login, cadastro, check-in), permissões por capacidade em `src/modules/accounts/permissions.ts`
aplicadas no servidor (rotas e páginas); `proxy.ts` é só uma barreira de redirecionamento. QR da EBD: token opaco aleatório, curto,
revogável (renovar/encerrar) e com expiração validados no servidor; presença única por membro e encontro garantida por índice único.

## O que existe

Membro: cadastro/entrada/saída, perfil (nome e senha), plano anual, capítulos do dia com marcar/desmarcar, leitor (edição, livro,
capítulo, fonte, seleção, cópia, destaques, salvos com nota, retomada), vídeo, devocional, versículo com arte (feed 1080×1350 e Stories
1080×1920, PNG), comunidade, EBD (check-in por QR, confirmação, histórico), jornada, conquistas, lembretes push.

No topo do Início, o versículo publicado abre o **devocional de hoje**: versículo, vídeo, reflexão e oração, nessa ordem. Etapas sem conteúdo
publicado não aparecem; se não houver versículo, o convite começa pelo próximo conteúdo disponível. Sem nenhum conteúdo, o convite não
aparece. A pessoa pode deslizar ou usar os botões para avançar e voltar; textos longos rolam normalmente e só avançam
quando o gesto começa no fim do texto. Na última etapa, **Concluir** ou deslizar para cima registra o dia e mostra a confirmação. Os endereços anteriores de
vídeo, devocional e arte do versículo continuam acessíveis. O plano de leitura permanece no Início.
Os quadros acompanham o gesto vertical; o vídeo próprio solicita o carregamento antecipado de metadados e só reproduz enquanto sua etapa está
ativa. A transição respeita a preferência por movimento reduzido.
Na etapa de vídeo, a reprodução automática é solicitada ao entrar. Se o navegador bloquear o som de um vídeo próprio, o app tenta
reproduzi-lo sem som e oferece **Ativar som**; se bloquear toda a reprodução, oferece um botão para iniciá-la. No YouTube, o player oficial
pode exigir um toque quando o navegador bloquear a reprodução automática. Ao sair da etapa, o player é removido.

Em **Conteúdo diário → Versículo do dia**, a equipe pode enviar imagem opcional de fundo JPEG, PNG ou WebP de até 2 MiB. Sem imagem,
o aplicativo usa o fundo padrão. A imagem é validada e convertida para WebP sem metadados, armazenada no PostgreSQL com as versões de
rascunho e publicação; agendamento e exclusão respeitam essas versões. O backup do banco inclui as imagens, que aumentam seu tamanho.

Bíblia e plano são leituras separadas. O leitor aberto por um dia do plano fica em **Planos**: segue a ordem do plano, permite marcar e
desmarcar o capítulo e volta à lista do dia. O leitor aberto pela **Bíblia** segue a sequência dos livros, deixa escolher livro e capítulo,
guarda onde a pessoa parou e não tem marcação de leitura. Ler o plano não altera essa retomada. O manifesto web e o ícone permitem adicionar o app à tela inicial;
a disponibilidade e o procedimento dependem do navegador e do sistema operacional.

No leitor, arraste o texto para a esquerda ou direita para mudar de capítulo. Os quadros acompanham o gesto; anterior e próximo são
preparados em memória por até 60 segundos, sem gravação no aparelho, exceto quando o navegador sinaliza economia de dados. Os botões
**Anterior** e **Próximo** continuam disponíveis; o gesto não altera a marcação de leitura. A seleção de versículos fecha após copiar ou
gravar uma ação com sucesso e é mantida em caso de erro.
Em dispositivos móveis, campos de entrada usam fonte de pelo menos 16 px para reduzir o zoom automático ao focar, sem desativar o zoom manual.

No Início, **Ler agora** abre o primeiro capítulo pendente do plano; ao terminar, o leitor oferece o próximo capítulo do mesmo dia,
inclusive quando muda de livro. A área Bíblia reúne retomada, exploração e salvos; a leitura do dia fica em Planos. Um versículo salvo abre diretamente em sua posição. O calendário do plano exibe um mês por vez.

O vídeo do dia abre em uma tela vertical imersiva. No painel de conteúdo diário, a equipe pode enviar vídeo próprio de até 5 minutos
e 600 MiB (MP4/MOV, WebM ou AVI). O servidor valida e converte para MP4 (H.264/AAC), sem cortar a imagem. Depois de pronto, use a prévia,
selecione o vídeo e salve o rascunho, agende ou publique. O vídeo já publicado continua disponível até a nova publicação. URLs do
YouTube existentes continuam funcionando com o player oficial. Vídeos verticais preenchem a tela; horizontais ficam inteiros, com faixas pretas.

A tela do vídeo ocupa toda a altura do aparelho, no estilo dos vídeos curtos (no computador, uma coluna vertical centralizada). Na lateral
ficam **curtir** (também com dois toques no vídeo próprio), **comentários**, **compartilhar** (compartilhamento nativo do aparelho, ou cópia do
link) e **salvar**. Um toque no vídeo próprio pausa; a barra fina na base permite avançar. Vídeos salvos ficam em **Perfil › Vídeos salvos** e
reabrem por `/video?data=AAAA-MM-DD`; datas futuras nunca são servidas. Curtidas, salvos e comentários são ligados ao vídeo publicado
(`local:<id>` ou `yt:<id>`) e as rotas ficam em `/api/video-social/*`.

Comentários aparecem para todos os membros logados com nome e inicial do sobrenome (a equipe vê o nome completo), até 500 caracteres e
no máximo 6 envios por minuto por pessoa. Cada membro pode excluir os próprios e denunciar os dos outros; ao receber denúncias de 3 membros
diferentes, o comentário é ocultado automaticamente até a equipe revisar. No portal, **Comentários** (permissão de conteúdo) lista o que
precisa de revisão ou todos, com **Ocultar**, **Restaurar** (zera as denúncias) e **Excluir**; as ações ficam na auditoria.

### Volume e operação dos vídeos próprios

No EasyPanel, monte um **volume persistente** no serviço do app em `/var/lib/acb/videos` e configure
`VIDEO_STORAGE_DIR=/var/lib/acb/videos`. O processo do container roda como usuário `node` e precisa ter permissão de leitura e escrita
nesse diretório. Sem a variável em produção, o upload é recusado em vez de gravar arquivos em armazenamento temporário. O Dockerfile inclui
FFmpeg/ffprobe; em desenvolvimento fora do Docker eles precisam estar instalados separadamente. Um worker interno processa a fila;
`VIDEO_WORKER_ENABLED=false` o desabilita. A conversão é limitada por tempo e threads; planeje CPU, disco e limite de upload do proxy.
O envio é cancelado após 60 segundos sem progresso ou 29 minutos no total. O Traefik corta em 60 segundos por padrão; em **Ambiente do
Traefik** no EasyPanel, mantenha `TRAEFIK_ENTRYPOINTS_HTTPS_TRANSPORT_RESPONDINGTIMEOUTS_READTIMEOUT=30m`.

O Postgres guarda estado e referências, não os arquivos. **Faça backup do banco e do volume**, e teste a restauração dos dois juntos.
Arquivos prontos antigos são preservados para não apagar vídeos referenciados; monitore espaço e defina uma política operacional de retenção.
O arquivo original é temporário e é removido após a conversão; conserve sua cópia original fora do app. Arquivos temporários de
envios/conversões interrompidos são removidos após a recuperação de jobs expirados. Streaming exige login de membro
e é liberado somente para vídeo publicado; a prévia exige permissão editorial no portal administrativo. URLs do app/admin e o volume precisam
continuar apontando para os mesmos dados em todos os containers; instalações com mais de uma réplica exigem armazenamento compartilhado.

O check-in da EBD abre a câmera dentro do app, usando a sessão atual. Se a câmera não estiver disponível ou for bloqueada,
o membro pode informar o link ou código exibido no painel. O uso da câmera exige permissão do navegador e uma origem segura (HTTPS).
Em **Admin → EBD → Disponibilidade do check-in**, administradores podem manter o início agendado para 3 de janeiro de 2027 (horário de Brasília), liberar imediatamente ou bloquear novos registros. Após a liberação, ainda é necessário um QR válido da sessão.

Painel: resumo da participação, leitura, devocionais, medalhas, comunidade e EBD. Filtros de 7 dias, 30 dias (padrão) ou todo o histórico disponível até hoje; a série de atividade do histórico é agrupada por mês quando cobre 30 dias ou mais entre as datas inicial e final. O ranking de engajamento ordena membros ativos por dias distintos com leitura, devocional, comentário ou presença. Empates compartilham posição. Gráficos e ranking respeitam permissões de progresso e EBD.

Gestão: planos (rascunho, geração da 1ª semana, publicação, importação em lote com prévia),
conteúdo diário (rascunho, prévia, agendamento, publicação), comunidade, versões da Bíblia, EBD (QR, encerrar/renovar, relatório por
data/horário/turma), membros (filtros de período, plano e turma), acessos (perfis, horários da equipe EBD, senha temporária, cadastro aberto/fechado).

Em **Conteúdo diário**, o calendário mensal mostra vídeo, versículo, devocional e oração, dias vazios e estados editorialmente distintos.
Selecione uma data para editar. É possível excluir um rascunho (cancelando seu agendamento) ou despublicar uma versão, cada ação
com confirmação; uma não apaga a outra. Despublicar um vídeo não exclui o arquivo do volume persistente. Vídeo convertido que ainda
não foi selecionado aparece como enviado, sem ser tratado como publicado.

## Limites conhecidos

- Não há confirmação de e-mail nem "esqueci minha senha" por e-mail (não há provedor de e-mail configurado). A recuperação é feita pelo
  administrador: **Acessos → Redefinir senha** gera uma senha temporária; a pessoa troca em **Perfil → Trocar senha**.
- Push só foi exercitado com remetente simulado nos testes; a entrega real exige HTTPS, as chaves VAPID e um aparelho. Não validado.
- A importação do calendário valida e aplica no rascunho, mas o calendário oficial de 365 dias depende da arte final (revisar os meses de cada bloco).
- `npm audit --omit=dev` aponta vulnerabilidades de severidade alta em `deepmerge-ts` e `effect`, dependências transitivas da CLI do Prisma 6; a correção sugerida pelo npm envolve atualizar para Prisma 7, mudança ainda não aplicada.
- A validação do QR com a câmera nativa e com dois celulares em rede real não foi feita (só fluxo web em navegador).

**Medalhas:** trilhas em `src/modules/medals/catalog.ts`. Sequência só conta marcação no dia do plano ou no seguinte; medalha conquistada não é retirada.

## App nativo (Android e iOS)

O projeto Expo fica em `mobile/`, com `package.json` próprio. Ele não é um serviço hospedado: usa a API deste site, em `APP_URL`, e nunca acessa o banco diretamente.

O compartilhamento usa `APP_URL/devocional/compartilhado/AAAA-MM-DD`. A web mostra a reflexão publicada sem login. Para abrir diretamente no Android, configure `ANDROID_APP_LINK_SHA256` no servidor com o SHA-256 do **certificado de assinatura do app** na Play Console (não o certificado de upload). O endpoint `/.well-known/assetlinks.json` deve responder com JSON via HTTPS no domínio público do app. Publique uma versão Android que inclua o filtro em `mobile/app.json` e teste o toque no link pelo WhatsApp em um aparelho com e sem o app instalado. No iPhone o destino permanece web até configurar e distribuir Universal Links.

```bash
cd mobile
npm ci
cp .env.example .env   # EXPO_PUBLIC_API_URL = mesmo host do APP_URL
npm start
```

- O servidor só responde ao host configurado em `APP_URL`. No Android com o servidor local, use `adb reverse tcp:3010 tcp:3010` e mantenha `http://localhost:3010`. Em um iPhone físico, use um endereço HTTPS de homologação.
- O login envia `X-ACB-Client: app` e recebe um token, guardado no Keychain/Keystore e enviado como `Authorization: Bearer`. Sessões do portal não aceitam Bearer.
- O login exige `LAGOINHA_API_KEY` e `INPEACE_TRUST_REAL_IP=true` no servidor, como no site.
- `EXPO_PUBLIC_*` vai embutido no app: não coloque segredos nessas variáveis.
- As telas do membro em `mobile/src/app` usam os mesmos caminhos do site. Ao mudar uma tela do membro no site, mude também a do app; o portal existe só no site.
- Publique o servidor antes do app: as telas dependem das rotas de leitura da API (`/api/daily`, `/api/ebd`, `/api/medals`, entre outras).
- As lojas pedem endereços públicos: política em `/privacidade`, suporte e regras dos comentários em `/suporte` e exclusão de conta em `/excluir-conta`. Defina `CONTACT_EMAIL` no servidor para exibir o e-mail de contato nessas páginas. Excluir a conta apaga os dados do membro no app, não o cadastro InPeace; contas com perfil de equipe precisam perder os perfis antes.
- O lembrete diário é agendado no próprio aparelho (até 60 dias à frente, renovado a cada abertura). Avisos enviados pelo portal só chegam ao app quando houver Firebase e APNs. No Expo Go do Android, notificações não funcionam; use um build instalado.
