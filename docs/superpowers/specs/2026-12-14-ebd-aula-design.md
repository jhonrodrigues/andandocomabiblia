# EBD como aula — design

Data: 2026-12-14 · Status: aguardando aprovação

## Intenção

A EBD é uma aula, não só um lugar para fazer check-in. Hoje o app registra presença (`EbdMeeting` + `EbdSession` + `EbdAttendance`) e a tela `/ebd` mostra apenas título, horário e botão de check-in. O encontro só passa a existir quando a equipe abre o QR, então o aluno não tem nada para estudar antes, durante ou depois.

Objetivo: o aluno encontra no app a aula da semana — tema, texto-base, esboço, perguntas e materiais do professor — antes do domingo, durante a aula (depois do check-in) e depois (inclusive quem faltou). O professor publica o próprio material, a equipe EBD aprova, e a administração acompanha a qualidade das aulas pela avaliação dos alunos.

## Objetivos

- Perfil **Professor** que prepara as próprias aulas no portal.
- **Escala**: cada aula é de uma data + horário (9h/17h) e tem um professor.
- **Aprovação** pela equipe EBD do horário antes de o material chegar ao aluno.
- **Tela da aula** no app do membro, acessível antes, durante e depois; arquivo de aulas passadas.
- Professor vê a **presença da própria turma**.
- **Avaliação do professor** pelo aluno (nota + comentário, identificados), visível apenas ao admin.

## Não-objetivos

- Editor rico (WYSIWYG). Textos são simples, com quebras de linha.
- Versionamento do material publicado (rascunho paralelo a uma versão publicada).
- Turmas além dos dois horários existentes (`EbdSlot` MORNING/EVENING).
- Chat, fórum ou comentários públicos na aula.

## Anti-objetivos

- Material chegar ao aluno sem aprovação da equipe EBD.
- Professor ver as avaliações sobre ele (nem média, nem comentários).
- Professor ver presença de turmas que não deu.
- Arquivo da aula acessível por URL a quem não tem permissão (ex.: material em revisão).
- Quebrar o check-in atual: QR, sessões, presença única por encontro e relatórios seguem como estão.

## Abordagens consideradas

- **A. Aula própria da EBD com upload de arquivos (escolhida).** Entidade de aula por data + horário, com professor, status e materiais; arquivos guardados no armazenamento local que já existe para vídeos. Custo: disco e backup crescem; precisa controlar o download.
- **B. Mesmo modelo, materiais só por link.** Mais barato, mas o professor pode trocar o arquivo por trás do link depois da aprovação, o que esvazia a aprovação; links quebram ou ficam privados.
- **C. Reaproveitar o conteúdo diário.** Descartada: é um conteúdo por data, sem professor, horário nem aprovação; adaptar custaria mais que A.

Decisão: **A, aceitando também links** (vídeo, Canva). O arquivo enviado fica preso à aprovação; o link é aceito sabendo que pode mudar.

## Decisões tomadas com a pessoa responsável

- Perfil Professor sobe os próprios materiais.
- A equipe EBD aprova o material antes de publicar.
- O professor vê a presença da própria turma.
- Avaliação: nota e comentário **com nome**; **o admin vê**; o professor não vê.
- Ordem de entrega: fase 1 (aula + aprovação + presença do professor) → fase 2 (avaliação) → fase 3 (anotações, plano, push de sábado, medalhas).

## Fase 1 — Aula, professor e aprovação

### Perfis e permissões

`src/modules/accounts/permissions.ts`:

- Novo `Role` `TEACHER` (rótulo "Professor", descrição "Preparar as próprias aulas da EBD e acompanhar a presença das suas turmas"). Entra em `ASSIGNABLE_ROLES`.
- Novas capacidades:
  - `ebd:teach` — TEACHER. Editar as próprias aulas, ver presença das próprias turmas.
  - `ebd:schedule` — ADMIN e COORDINATOR. Criar/editar a escala (data, horário, professor, tema).
- `TEACHER` recebe também `admin:access` (entra no portal).
- Aprovar/devolver/editar aula publicada: `ebd:manage` **e** o horário da aula em `operableSlots(actor)` (ADMIN tem todos). Reaproveita `EbdAssignment`.
- Uma conta pode acumular perfis (ex.: professor que também opera QR = TEACHER + EBD_TEAM).

### Dados (Prisma, migração nova)

```prisma
enum EbdLessonStatus { DRAFT IN_REVIEW PUBLISHED }
enum EbdMaterialKind { FILE LINK }

// Aula de um horário num encontro. Uma por (encontro, horário).
model EbdLesson {
  id           String          @id @default(uuid())
  meetingId    String
  slot         EbdSlot
  teacherId    String?         // SetNull se a conta sumir; a aula continua no arquivo
  status       EbdLessonStatus @default(DRAFT)
  title        String          // tema da aula
  baseText     String?         // ex.: "Romanos 8.1-17"
  summary      String?         // esboço, texto simples
  questions    String[]        // perguntas de discussão, até 10
  reviewNote   String?         // observação da última devolução
  submittedAt  DateTime?
  publishedAt  DateTime?
  publishedById String?
  createdAt    DateTime        @default(now())
  updatedAt    DateTime        @updatedAt
  meeting   EbdMeeting @relation(...Cascade)
  teacher   User?      @relation("LessonTeacher", ...SetNull)
  materials EbdLessonMaterial[]
  @@unique([meetingId, slot])
  @@index([teacherId])
}

model EbdLessonMaterial {
  id        String          @id @default(uuid())
  lessonId  String
  kind      EbdMaterialKind
  label     String          // nome exibido
  url       String?         // LINK: https apenas
  fileName  String?         // FILE: nome original, só exibição
  mime      String?
  bytes     Int?
  position  Int             @default(0)
  createdAt DateTime        @default(now())
  lesson EbdLesson @relation(...Cascade)
}
```

- `EbdMeeting` continua sendo o domingo (data única). A escala faz `upsert` do encontro pela data, como `openSession` já faz.
- O título do encontro (`EbdMeeting.title`) continua existindo para o QR e relatórios. Ao agendar, se o encontro não existe, é criado com o tema da aula.
- Ao abrir o QR, o formulário vem preenchido com o título do encontro (não o tema de um horário), para o título não alternar entre 9h e 17h. `openSession` não muda. A sessão não ganha FK para a aula: aula e sessão se ligam por (meetingId, slot).

### Arquivos

- Guardados em `<storageRoot()>/ebd/<materialId>` reaproveitando `src/modules/video/storage.ts` (`VIDEO_STORAGE_DIR`): mesmo volume, mesmo backup, sem variável de ambiente nova. Extrair de `storage.ts` só o necessário para receber bytes com limite (sem duplicar a lógica de streaming).
- Tipos aceitos: PDF, PPTX, DOCX, PNG, JPEG. Validação por extensão **e** assinatura dos primeiros bytes (PDF `%PDF`, Office ZIP `PK`, PNG, JPEG). Limite: 25 MB por arquivo, 10 materiais por aula.
- Nome no disco é o `id` do material (nunca o nome enviado).
- Download: `GET /api/ebd/materials/[id]` no host do app. Autoriza:
  - aula `PUBLISHED` → qualquer membro logado;
  - senão → professor da aula, equipe EBD do horário, admin.
  - Resposta com `Content-Type` salvo, `X-Content-Type-Options: nosniff`, `Content-Disposition: inline` só para PDF/imagem, `attachment` para Office. `Cache-Control: private`.
- Excluir material ou aula remove o arquivo do disco (depois do commit no banco).

### Ciclo de vida

```
DRAFT ──professor envia──▶ IN_REVIEW ──equipe aprova──▶ PUBLISHED
  ▲                            │                            │
  └──equipe devolve c/ obs.────┘◀──equipe devolve c/ obs.───┘
```

| Ação | Quem | De → Para | Regra |
| --- | --- | --- | --- |
| Agendar / alterar escala | `ebd:schedule` | cria DRAFT | Data deve ser domingo; um por (data, horário). Alterar data, horário ou professor só em DRAFT e só até a data da aula (depois dela, quem está na escala é quem deu a aula). Trocar professor mantém o conteúdo. |
| Editar conteúdo e materiais | professor da aula | DRAFT | Só em DRAFT. |
| Enviar para revisão | professor da aula | DRAFT → IN_REVIEW | Exige título; limpa `reviewNote`. |
| Retirar da revisão | professor da aula | IN_REVIEW → DRAFT | Para corrigir algo antes da análise. |
| Aprovar | equipe do horário / admin | IN_REVIEW → PUBLISHED | Grava `publishedAt`, `publishedById`. |
| Devolver | equipe do horário / admin | IN_REVIEW ou PUBLISHED → DRAFT | Observação obrigatória (1–500). Aula publicada devolvida some do aluno até nova aprovação. |
| Editar direto | equipe do horário / admin | qualquer status | Correção pontual sem mudar status. |
| Excluir aula | `ebd:schedule` | — | Só se DRAFT ou IN_REVIEW. |

Toda transição grava `AuditLog` (`ebd.lesson.*`), como o restante do módulo.

### Push

Reaproveita `deliver()` de `src/modules/push/service.ts` com inscrições ativas (`expiredAt: null`). Falha de push nunca bloqueia a transição.

- Enviar para revisão → membros com `EBD_TEAM` atribuídos ao horário (+ admins não recebem, para não virar ruído).
- Aprovar / devolver → professor da aula. Devolução inclui o início da observação.

### Portal (host admin)

- Navegação: nova seção **Aulas** (`/aulas`, cap `ebd:teach` ou `ebd:schedule` ou `ebd:manage`).
  - Professor: "Minhas aulas" — próximas e passadas, status, botão editar/enviar, observação de devolução em destaque.
  - Escala (`ebd:schedule`): criar aula (data, horário, professor, tema), lista por domingo com os dois horários.
  - Revisão (`ebd:manage`): fila "Aguardando aprovação" dos horários operáveis, com prévia idêntica à do aluno, botões Aprovar / Devolver.
- `/aulas/[id]`: editor (tema, texto-base, esboço, perguntas, materiais com upload e links, ordenar/remover) e, para o professor, a **presença da turma** (nomes e horário de check-in de `EbdAttendance` com `meetingId` da aula e `session.slot` igual ao da aula).
- Seletor de professor lista contas ativas com perfil TEACHER.

### App do membro

- `/ebd`: o cartão do próximo domingo mostra as aulas do encontro (por horário: tema, professor, texto-base). Se publicada, botão **Ver aula**. Se não, só tema/horário ("Material em preparação").
- `/ebd/aula/[id]`: tema, professor, horário, texto-base (abre no leitor quando a referência for reconhecida pelo parser existente; senão texto simples), esboço, perguntas, materiais. Só renderiza conteúdo se `PUBLISHED`; senão 404.
- `/ebd/confirmado`: depois do check-in, botão principal **Abrir a aula** (aula do horário da sessão, se publicada).
- `/ebd/aulas`: arquivo das aulas publicadas, mais recentes primeiro, paginado (reaproveita o padrão de paginação do admin). Serve a quem faltou.

### Testes

- Integração (`tests/integration/ebd-lessons.test.ts`): transições válidas e inválidas por perfil; professor não edita aula de outro nem aula em revisão; equipe de outro horário não aprova; aula não publicada invisível ao membro; download negado para material não publicado; presença do professor limitada às suas aulas.
- Unit: validação de assinatura de arquivo.
- E2E: fluxo professor envia → equipe aprova → membro vê e baixa.

## Fase 2 — Avaliação do professor

```prisma
model EbdLessonRating {
  id        String   @id @default(uuid())
  lessonId  String
  userId    String
  score     Int      // 1..5
  comment   String?  // até 1000
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  @@unique([lessonId, userId])
}
```

- Só avalia quem tem presença naquela aula (encontro + horário). Pode criar/editar até 7 dias após a data.
- Na tela da aula (depois do check-in) e na confirmação: "Como foi a aula?" — estrelas + comentário opcional. Aviso fixo: "Sua avaliação é lida pela coordenação da EBD."
- Nova capacidade `ebd:ratings` — **só ADMIN**. Portal: por professor (média, nº de avaliações, evolução por aula) e lista de comentários com nome do aluno, data e nota.
- Professor nunca recebe esses dados em nenhuma rota; teste de integração garante.

## Fase 3 — Engajamento (implementada; decisões de quem construiu)

- Anotação: qualquer membro, em aula publicada (inclusive quem faltou); 5000 caracteres; vazia apaga; sem rota de leitura para terceiros.
- Leituras da semana: dias do plano de segunda ao domingo da aula, com capítulos lidos pelo aluno.
- Lembrete: sábado ≥ 18h (Brasília), um por encontro (`EbdMeeting.reminderSentAt`), só se houver aula publicada; mesma audiência dos avisos gerais.
- Medalhas: trilha `study` = aulas com anotação (1, 4, 12, 26).

- Complementos: versículos-chave, versículo para memorizar e desafio na aula; desafio cumprido (trilha `challenge`); aula preparada = presença com toda a semana do plano concluída (trilha `prepared`); caderno `/ebd/caderno`; publicação agendada (`publishedAt` no futuro esconde do aluno); reordenar materiais; prévia idêntica (`LessonContent`) na revisão; média por aula no relatório; QR já preenchido com o título do encontro; avaliação também na confirmação do check-in.

Itens originais:

- Anotações privadas do aluno por aula (só o próprio aluno lê).
- Ligação com as leituras da semana do plano e progresso do aluno nelas.
- Push de sábado com o tema da aula publicada.
- Medalhas: preparou-se para N aulas, avaliou aulas.

## Escopo da entrega

Fase 1 e fase 2 em migrações separadas, nesta ordem; a fase 1 é entregue e validada antes de começar a 2. Fase 3 fica fora.

## Decisões de quem constrói (revisar)

- Escala só muda em DRAFT e até a data da aula; isso protege a aprovação e define quem vê a presença.
- Professor pode retirar a aula da revisão.
- QR usa o título do encontro; `openSession` intacto.
- "Membro logado" = mesma regra de acesso de `/ebd` hoje (`requirePageUser`).
- Arquivos no mesmo volume de `VIDEO_STORAGE_DIR` (app e portal são o mesmo processo Next). O `npm run backup` cobre só o banco; esse volume precisa de cópia própria.

## Restrições

- Next.js da versão instalada: ler `node_modules/next/dist/docs/` antes de criar rotas.
- Mesmo banco, mesmo serviço, migração Prisma nova; nada de dependência nova (upload com Web Streams, como o vídeo).
- Toda autorização no servidor via `can()` + checagem de horário/professor.
- Portal e app em hosts separados (cookies distintos); download de material fica no host do app.
- Acessibilidade: formulários com rótulos, estados de status com texto (não só cor).

## Deixado para quem constrói

- Layout exato das telas, seguindo `docs/02_FIDELIDADE_VISUAL.md` e componentes existentes.
- Formato da paginação do arquivo e da fila de revisão.
- Ordem interna das tarefas dentro de cada fase.
