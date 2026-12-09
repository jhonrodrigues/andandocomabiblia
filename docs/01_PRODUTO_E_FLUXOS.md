# 01 — Produto e fluxos

**Andando com a Bíblia 2027** é o web app da Lagoinha Alphaville para guiar a leitura bíblica ao longo de 2027, oferecer a reflexão da campanha e conectar os membros ao estudo semanal da EBD.

| Perfil | Ações principais |
| --- | --- |
| Membro | Ler, trocar a edição ativa, marcar capítulos, destacar ou salvar versículos, guardar notas, acompanhar a própria jornada, confirmar presença na EBD, compartilhar a arte diária e ajustar lembretes |
| Administração | Gerir acessos, permissões, conteúdo, planos de leitura, catálogo de versões e operação da campanha |
| Conteúdo | Preparar e publicar planos, devocionais, vídeos, versículos e links da comunidade |
| Equipe EBD | Operar sessões e presenças das turmas atribuídas |
| Coordenação | Consultar relatórios autorizados de progresso e de presença, com filtro por período, plano e turma |

## Leitura

- A navegação principal dá acesso a **Início, Bíblia, Planos, EBD e Perfil**. O Início traz a ação **Ler agora**, os atalhos de conteúdo e o progresso do plano. O menu **Onde continuar?** reúne retomada, leitura do dia e salvos.
- O plano é fixado nas datas da campanha de 2027. As passagens do dia são estruturadas em capítulos individuais para marcar e desmarcar. Abrir um capítulo no leitor preserva o contexto do plano e permite voltar à lista sem perder progresso.
- O leitor oferece edição, livro e capítulo, fonte ajustável, anterior e próximo, seleção de um ou mais versículos, cópia com referência, destaques, salvos com nota e retomada por conta. O plano e os destaques são registros independentes. Navegar até o fim de um capítulo não conclui a leitura por conta própria.
- O progresso deriva dos capítulos marcados. Um dia concluído tem todos os capítulos obrigatórios marcados. A sequência usa datas consecutivas concluídas. Mudanças no plano preservam as leituras anteriores. O painel de coordenação e a tela do membro respeitam o acesso de cada conta.

## EBD e gamificação

- A Escola Bíblica Dominical estuda as leituras da semana. A referência da campanha prevê horários de **9h às 9h50** e **17h às 17h50**, aos domingos, na Lagoinha Alphaville. Os horários podem ser ajustados no cadastro de sessões.
- A equipe cria ou seleciona a aula, abre a sessão da turma e exibe o QR na sala. O membro abre o link com a câmera do celular, entra se necessário e confirma a presença.
- Um mesmo encontro pode ter várias sessões. A presença vale uma vez por membro e encontro, guardando a sessão real. Exibir confirmação, horário, histórico pessoal e totais por turma para a equipe.
- O padrão sugerido é **15 minutos** de validade, ajustável. A equipe pode encerrar ou regenerar. A nova emissão invalida o QR anterior. O servidor valida a sessão e registra hora, presença e ator de operação conforme o fluxo.
- Começar os marcos com primeira leitura concluída, sete dias consecutivos e primeira presença na EBD. O texto incentiva a constância e reconhece a evolução pessoal.

## Conteúdo, catálogo e lembretes

- Conteúdo diário por data com rascunho, prévia, publicação e, na etapa editorial, agendamento. O vídeo do YouTube abre em player incorporado, com link de abertura direta quando indisponível.
- O versículo do dia exibe referência e edição. A arte usa marca oficial com dois tamanhos: feed 1080 × 1350 e Stories 1080 × 1920. A opção de download disponibiliza o PNG onde o compartilhamento nativo não estiver disponível.
- O admin da Bíblia cadastra sigla, nome, identificador da fonte, idioma e situação de uso. Define quais edições ficam ativas e a padrão. A versão escolhida pelo membro persiste e há retorno à edição padrão quando necessário.
- O admin mantém texto e convite da comunidade. O perfil permite preferências de lembrete e horário. A implementação de push usa a permissão real do navegador, inscrições por dispositivo e validação de entrega em ambiente HTTPS.
