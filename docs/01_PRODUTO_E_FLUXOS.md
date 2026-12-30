# 01 — Produto e fluxos

**Andando com a Bíblia 2027** é o web app da Lagoinha Alphaville para guiar a leitura bíblica ao longo de 2027, oferecer a reflexão da campanha e conectar os membros ao estudo semanal da EBD.

| Perfil | Ações principais |
| --- | --- |
| Membro | Ler, trocar a edição ativa, marcar capítulos, destacar ou salvar versículos, guardar notas, acompanhar a própria jornada, confirmar presença na EBD, compartilhar a arte diária e ajustar lembretes |
| Administração | Gerir acessos, permissões, conteúdo, planos de leitura, catálogo de versões e operação da campanha |
| Conteúdo | Preparar e publicar planos, devocionais, vídeos, versículos e links da comunidade |
| Equipe EBD | Operar sessões e presenças das turmas atribuídas; aprovar ou devolver o material das aulas desses horários |
| Professor | Preparar as próprias aulas (tema, texto-base, esboço, perguntas, arquivos e links), enviar para aprovação e ver a presença das próprias turmas |
| Pastor | Preparar devocional, vídeo, versículo e oração das datas atribuídas e enviar para aprovação da equipe de conteúdo |
| Coordenação | Consultar relatórios autorizados de progresso e de presença, com filtro por período, plano e turma; montar a escala de aulas |

## Leitura

- A navegação principal dá acesso a **Início, Bíblia, Planos, EBD e Perfil**. O Início traz a ação **Ler agora**, os atalhos de conteúdo e o progresso do plano. A área **Bíblia** reúne retomada, exploração e salvos; a leitura do dia fica em **Planos**.
- O plano é fixado nas datas da campanha de 2027. As passagens do dia são estruturadas em capítulos individuais para marcar e desmarcar. Abrir um capítulo no leitor preserva o contexto do plano e permite voltar à lista sem perder progresso.
- O leitor oferece edição, livro e capítulo, fonte ajustável, anterior e próximo, seleção de um ou mais versículos, cópia com referência, destaques, salvos com nota e retomada por conta. O plano e os destaques são registros independentes. Navegar até o fim de um capítulo não conclui a leitura por conta própria.
- O progresso deriva dos capítulos marcados. Um dia concluído tem todos os capítulos obrigatórios marcados. A sequência usa datas consecutivas concluídas. Mudanças no plano preservam as leituras anteriores. O painel de coordenação e a tela do membro respeitam o acesso de cada conta.

## EBD e gamificação

- A Escola Bíblica Dominical estuda as leituras da semana. A referência da campanha prevê horários de **9h às 9h50** e **17h às 17h50**, aos domingos, na Lagoinha Alphaville. Os horários podem ser ajustados no cadastro de sessões.
- A equipe cria ou seleciona a aula, abre a sessão da turma e exibe o QR na sala. O membro abre o link com a câmera do celular, entra se necessário e confirma a presença.
- Um mesmo encontro pode ter várias sessões. A presença vale uma vez por membro e encontro, guardando a sessão real. Exibir confirmação, horário, histórico pessoal e totais por turma para a equipe.
- O padrão sugerido é **15 minutos** de validade, ajustável. A equipe pode encerrar ou regenerar. A nova emissão invalida o QR anterior. O servidor valida a sessão e registra hora, presença e ator de operação conforme o fluxo.
- **A EBD é uma aula.** Cada domingo e horário tem uma aula com professor. A coordenação ou o admin monta a escala (data, horário, professor, tema). O professor preenche texto-base, versículos-chave (abrem no leitor, no versículo), esboço, perguntas, versículo para memorizar, desafio prático da semana e materiais (PDF, PowerPoint, Word, PNG ou JPEG até 25 MB, até 10 por aula, além de links https) e envia para revisão. A equipe EBD do horário aprova, publicando na hora ou numa data e hora agendadas (Brasília), ou devolve com observação. A revisão mostra a prévia exata da tela do aluno. Os materiais podem ser reordenados. O professor pode retirar a aula da revisão. A escala só muda em rascunho e até a data da aula.
- O membro vê a aula do domingo em **EBD** antes da aula (tema e horário; material quando publicado), abre a aula depois do check-in e encontra as aulas anteriores em **Aulas anteriores**, inclusive as que perdeu. Material de aula não publicada nunca é servido ao membro.
- Na aula publicada, o membro vê as **leituras da semana** (segunda ao domingo da aula) com o próprio progresso no plano escreve **anotações privadas**, que só ele lê e que ficam reunidas em **Meu caderno**, e marca o **desafio** como cumprido. Trilhas de medalhas: **Estudo** (aulas anotadas), **Preparo** (presenças com todas as leituras da semana concluídas) e **Desafios** (desafios cumpridos). No sábado, a partir das 18h, quem tem notificações ligadas recebe um aviso único com o tema da aula publicada de domingo.
- Quem fez check-in no horário da aula pode avaliá-la (nota de 1 a 5 e comentário opcional) até 7 dias depois. Ela também aparece na confirmação do check-in. A avaliação é identificada e só o admin a lê (média por professor e por aula, e comentários), em **Aulas › Avaliações dos professores**; o professor não vê.
- Começar os marcos com primeira leitura concluída, sete dias consecutivos e primeira presença na EBD. O texto incentiva a constância e reconhece a evolução pessoal.

## Conteúdo, catálogo e lembretes

- Em **Devocionais anteriores**, no Início, o membro revê qualquer dia passado já publicado. Rever não registra conclusão nem conta para medalhas: só o devocional do próprio dia conta. Dias futuros nunca aparecem.
- Conteúdo diário por data com rascunho, prévia, publicação e, na etapa editorial, agendamento. O vídeo do YouTube abre em player incorporado, com link de abertura direta quando indisponível.
- O versículo do dia exibe referência e edição. A arte usa marca oficial com dois tamanhos: feed 1080 × 1350 e Stories 1080 × 1920. A opção de download disponibiliza o PNG onde o compartilhamento nativo não estiver disponível.
- O admin da Bíblia cadastra sigla, nome, identificador da fonte, idioma e situação de uso. Define quais edições ficam ativas e a padrão. A versão escolhida pelo membro persiste e há retorno à edição padrão quando necessário.
- O admin mantém texto e convite da comunidade. O perfil permite preferências de lembrete e horário. A implementação de push usa a permissão real do navegador, inscrições por dispositivo e validação de entrega em ambiente HTTPS.
