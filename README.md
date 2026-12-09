# Andando com a Bíblia 2027 — app web (Etapa 1)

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
npm run db:seed               # contas de desenvolvimento, edições ARA/NVI e plano (veja SEED_* no .env.example)
npm run bible:fixture         # servidor de TEXTO SIMULADO em :4010 (só se BIBLE_API_SIMULATED=true)
npm run dev                   # http://localhost:3010
```

Contas de desenvolvimento: e-mails e senhas vêm de `SEED_*` no `.env`. Perfis: administrador (`ADMIN`),
dois membros e coordenação (`COORDINATOR`). Rodar o seed de novo realinha senha e perfis. O seed recusa `NODE_ENV=production`.
Com `SEED_PUBLISH_FIRST_WEEK=true` o seed já publica a semana de `referencias/calendario/Primeira_Semana_2027.json`;
caso contrário, publique em **Perfil → Painel administrativo → Planos → Gerar primeira semana → Publicar plano**.
`CAMPAIGN_TODAY_OVERRIDE=2027-01-03` simula "hoje" fora de produção.

## Verificações

| Comando | O que faz |
| --- | --- |
| `npm run lint` / `npm run typecheck` | ESLint e TypeScript |
| `npm test` | Vitest: unidade + integração no PostgreSQL local (provedor bíblico sempre simulado) |
| `npm run test:e2e` | Playwright (Chromium, desktop 1440×900 e celular 390×844): publicação, leitura, destaque, salvo, progresso, recarga, permissões, anônimo. Sobe o fixture e o app se não estiverem rodando |
| `npm run build` | Build de produção |
| `npm run bible:smoke [EDIÇÃO]` | Lista livros e abre Gênesis 1 **no provedor configurado**. Sai com 2 se não configurado e 3 se estiver apontando para o fixture simulado |

## API da Bíblia

Camada dedicada em `src/integrations/bible/`; regras de domínio em `src/modules/bible/`. O token só existe em variáveis de
ambiente do servidor (`BIBLE_API_*`, sem `NEXT_PUBLIC_`) e nunca é enviado ao navegador, aos logs ou ao painel.
O adaptador atual (`bolls-compatible`) segue o contrato observado no Church (`/get-books/{ed}/`, `/get-chapter/{ed}/{livro}/{cap}/`);
cabeçalho e esquema do token são configuráveis (`BIBLE_API_AUTH_HEADER`, `BIBLE_API_AUTH_SCHEME`).

**Pendente:** o provedor, a URL, a forma de autenticação, os identificadores de edição e os formatos reais **ainda não foram
confirmados nesta máquina** (não há token real). Nenhum teste contra a API real foi executado. Com `BIBLE_API_SIMULATED=true`
o leitor exibe o aviso "Texto de teste local" e o texto simulado nunca entra no cache. Para validar: configurar os valores reais,
`BIBLE_API_SIMULATED=false`, rodar `npm run bible:smoke` e abrir um capítulo no leitor. Cache de texto só é gravado quando a
edição tem `cacheAllowed=true` (padrão `false`, até a licença ser confirmada).

## Estrutura

```
prisma/                 schema, migrações, seed local
src/app/                rotas (App Router): (public) entrada, (app) membro e /admin, api/*
src/modules/            domínio: accounts (sessão, permissões), bible (cânone, edições, capítulo), plans, reading, admin
src/integrations/bible/ provedor da API bíblica (adaptador + tipos)
src/components/         ui, shell, reader, plan, admin, auth
src/styles/             prototype.css (portado do protótipo) e app.css
tests/                  unit, integration, e2e
```

Segurança: sessão por cookie httpOnly com token opaco (hash SHA-256 no banco), `scrypt` para senhas, verificação de origem em
mutações, limitação de tentativas de login, permissões por capacidade em `src/modules/accounts/permissions.ts` aplicadas no servidor
(rotas e páginas). `proxy.ts` é só uma barreira de redirecionamento; a autorização real não depende dele.

## Disponível na Etapa 1 × ainda indisponível

Disponível: cadastro/entrada/saída, perfil, plano anual (semana publicada), lista de capítulos do dia com marcação/desmarcação,
leitor (edição, livro, capítulo, fonte, anterior/próximo, seleção, cópia com referência, destaques em 5 cores, salvos com nota,
retomada), versículos salvos agrupados por livro, jornada, painel (visão geral, planos, membros, acessos).

Em breve (telas já existem com aviso): vídeo, devocional, versículo/arte compartilhável, comunidade, conquistas, lembretes/push,
EBD e QR, conteúdo diário, catálogo editorial de versões, atribuição de perfis pela interface, importação do calendário de 365 dias.
Hoje o único plano importável é a primeira semana; edição manual por data funciona.
