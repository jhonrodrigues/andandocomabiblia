# Andando com a Bíblia 2027 — Guia de telas

Web app da Lagoinha Alphaville para acompanhar a leitura da Bíblia durante 2027, acessar o vídeo e o devocional do dia e aprofundar a leitura da semana na Escola Bíblica Dominical. Este guia registra a proposta de design e os critérios para a implementação no Codex.

## O que foi aproveitado das referências

- **Manual visual da Templum.** As páginas 2 a 5 trazem símbolo, assinaturas e padrão gráfico. A página 6 define a paleta. As páginas 7 e 8 já mostram os mockups do app recoloridos na identidade oficial. A página 9 conecta o app ao material impresso.
- **Mockups do app.** As três imagens mostram duas estruturas de tela, Início e “Onde continuar?”. O Início tem logo e perfil no topo, saudação, foto da Bíblia com ação de leitura, progresso do plano e quatro atalhos. A retomada usa cabeçalho fotográfico, painel claro sobreposto, atalhos em lista e botão de continuar. O padrão de navegação do mockup é o ponto de partida para as outras telas.
- **Prévia HTML da campanha.** Informa o calendário fixo de 2027, os quatro passos de leitura (ore, leia, reflita e responda), vídeos curtos, comunidade no WhatsApp, EBD e os eventos Leitura de 60 horas e Bíblia manuscrita. A página apresenta a campanha e o web app acompanha a participação de cada pessoa.
- **Folheto do plano.** O plano é dividido por datas e inclui Antigo Testamento, Novo Testamento e Salmos. O protótipo incorpora os sete primeiros dias e expande intervalos, como Gênesis 1–2, em dois itens marcáveis. Há cabeçalhos repetidos no arquivo do folheto. Antes da importação integral, revisar os meses de cada bloco com a arte final.
- **Briefing da reunião.** Acrescenta o check-in, o dashboard, o lembrete diário por push, a gamificação, a exportação do versículo e a base própria em PostgreSQL.

## Identidade aplicada

| Elemento | Aplicação |
| --- | --- |
| Azul profundo `#112532` | Texto principal, áreas de destaque, capa e contraste |
| Laranja `#E0680E` | Ação principal, barra de progresso e realce gráfico |
| Cinza azulado `#525C65` | Texto secundário e metadados |
| Papel `#EFEBE7` | Fundo do app |
| Creme `#FFFDFB` e pêssego `#F6DBC4` | Extensões usadas na prévia da campanha para superfícies e ícones |
| Funnel Display | Tipografia reaproveitada da prévia HTML, com títulos fortes e corpo confortável |
| Assinatura e símbolo | Assinatura oficial com livro, versão clara sobre fundo escuro e símbolo para ícone |
| Fotografia editorial | Bíblia aberta com luz quente no Início, na retomada de leitura e na capa do vídeo demonstrativo |

No celular, a navegação inferior mantém **Início, Bíblia, Planos, EBD e Perfil**. A Comunidade permanece entre os quatro atalhos do Início. **Minha jornada** fica acessível pela sequência no Início, pelo Perfil e após o check-in. No desktop, as mesmas cinco entradas ficam na lateral.

## Mapa de telas

| Grupo | Telas do protótipo | Ação principal |
| --- | --- | --- |
| Entrada | Boas-vindas, Entrar, Cadastro | Conhecer a campanha e iniciar o acesso |
| Hoje | Início | Abrir a leitura do dia, com vídeo, devocional, retomada e comunidade em um toque |
| Bíblia | Onde continuar?, Leitura do dia, Leitor, Capítulos salvos | Marcar cada capítulo, abrir o texto e retomar a leitura |
| Plano | Plano anual | Selecionar uma data, acompanhar os capítulos e recuperar dias anteriores |
| Conteúdo | Vídeo do dia, Devocional do dia, Versículo do dia, Comunidade | Ver o vídeo incorporado, refletir, compartilhar uma imagem e acompanhar as iniciativas da igreja |
| EBD | EBD, Instrução de check-in, Validação do QR, Confirmação e Histórico | Escanear o QR da aula e confirmar a presença no horário identificado |
| Progresso | Minha jornada, Conquistas | Ver capítulos, sequência, check-ins e marcos pessoais |
| Preferências | Meu perfil, Lembrete diário | Atualizar o nome e escolher o horário do lembrete |
| Administração | Visão geral, Planos, Conteúdo diário, Comunidade, Versões, EBD e QR, Membros e detalhe, Acessos | Publicar conteúdo, gerar QR e consultar o progresso |
| Referência | Identidade visual | Conferir marca, cores, tipo e botões no próprio protótipo |

## Regras representadas na primeira versão

1. **Leitura.** Um dia fica concluído após a marcação de todos os capítulos. O plano exibe dias concluídos sobre 365. A sequência conta datas consecutivas concluídas. A pessoa pode desmarcar um capítulo, ler dias anteriores e salvar capítulos para rever.
2. **EBD.** A igreja se reúne aos domingos, das 9h às 9h50 e das 17h às 17h50, na Lagoinha Alphaville. A equipe gera um QR para a data e o horário. O membro aponta a câmera do celular para o QR, abre o app e confirma. A proposta é contar uma presença por membro por encontro semanal, com o horário registrado. A janela demonstrativa é de 15 minutos e a equipe pode encerrar ou renovar o QR.
3. **Gamificação.** Três marcos demonstrados: primeira leitura concluída, sete dias consecutivos e primeira presença na EBD. O dashboard pessoal mostra os números e as presenças registradas.
4. **Vídeo e devocional.** Em produção, ambos serão vinculados à data do plano e publicados pela equipe. A prévia usa um vídeo técnico de teste no YouTube e um devocional demonstrativo.
5. **Versículo.** A pessoa escolhe azul ou laranja e gera um PNG de 1080 × 1350 para feed ou 1080 × 1920 para Stories. O compartilhamento pelo dispositivo depende da disponibilidade do navegador. O download fica disponível como alternativa.
6. **Lembrete.** A preferência de horário é configurável e o app prevê o estado de permissão, bloqueio ou indisponibilidade de push. A demonstração guarda a preferência no navegador. A execução diária entra na implementação.

## Painel administrativo

| Área | Operação |
| --- | --- |
| Planos de leitura | Cadastrar planos e editar capítulos por data. Salvar rascunho e publicar. Na implementação, preparar importação em lote com prévia de erros, versão do plano e revisão antes de publicar o calendário de 365 dias. |
| Conteúdo diário | Publicar devocional, vídeo do YouTube e versículo por data. Título e referência alimentam a área do membro. Na implementação, oferecer agendamento e prévia. |
| Comunidade | Atualizar o convite do WhatsApp e o texto exibido no app. |
| Versões da Bíblia | Cadastrar e editar sigla, nome, fonte e situação de uso. Ativar, desativar e definir padrão. O membro pode selecionar uma versão ativa. A integração da fonte e do texto bíblico entra no desenvolvimento. |
| EBD | Gerar e renovar o QR por data e horário, encerrar o link e consultar o total de presenças. |
| Membros | Buscar a pessoa e consultar capítulos, dias concluídos, sequência e presenças. O detalhe indica leitura por data e histórico de EBD. |
| Acessos | Administrador tem visão geral. Conteúdo edita publicações. Equipe EBD opera encontros atribuídos. Coordenação consulta relatórios de participação. |

### Fluxo do QR da EBD

1. A equipe informa o encontro e escolhe o horário da turma. O painel gera um QR com o link daquela sessão para exibir no telão ou no celular.
2. O membro escaneia com a câmera do celular. Se precisar entrar na conta, o app retoma o mesmo link após o login, dentro da validade da sessão.
3. O servidor valida o vínculo do QR com a sessão, o prazo e a pessoa autenticada. Ao confirmar, registra membro, encontro, horário e instante do check-in.
4. Uma confirmação repetida deve devolver a mesma presença. As turmas de 9h e 17h têm QRs próprios, vinculados ao mesmo encontro quando forem horários alternativos do mesmo estudo. Assim o relatório distingue as turmas e a gamificação conta uma presença para o encontro.
5. A equipe pode encerrar ou renovar o QR. Renovar revoga o código anterior. Um QR exibido durante a aula reduz a janela de compartilhamento, mas uma foto repassada ainda pode permitir check-in remoto enquanto o token estiver válido.

## Handoff para o Codex

- **PostgreSQL próprio.** Modelar usuários e perfis de acesso, planos e revisões, calendário por data, marcações, conteúdos e estados de publicação, catálogo de versões, encontros e horários da EBD, presenças, preferências e inscrições de push. Preservar histórico de leitura ao atualizar um plano publicado.
- **QR e consistência.** Usar token opaco aleatório, com expiração e revogação verificadas no servidor. Gravar a sessão do horário escolhido como parte da presença. Aplicar unicidade por membro e encontro no PostgreSQL. Prever registros de auditoria para abertura, encerramento e correções de presença.
- **Relatórios.** Liberar visualização individual apenas para os perfis autorizados. Permitir filtro por período, plano e turma na fase de implementação. O painel do membro usa exclusivamente o histórico da própria conta.
- **Dados a confirmar com o cliente.** Edições bíblicas, autorização de uso e fonte de texto, arte final do calendário, playlist, convite da comunidade, responsáveis pelas publicações, duração do QR e quem terá acesso nominal aos relatórios.
- **Limite da prévia.** O HTML mostra uma semana do plano e opera com dados demonstrativos guardados no navegador. O QR desenhado é válido como imagem, e o botão **Simular leitura do QR** abre a visão do membro nesse mesmo navegador. A validação entre celulares, o login, as permissões de servidor, a sincronização, o calendário completo e o push pertencem à implementação.

## Roteiro para revisar com o cliente

1. No Início, abra **Ler agora**, tique os dois capítulos restantes e confira a sequência em **Minha jornada**.
2. Em **Perfil → Painel administrativo → EBD**, gere o QR para um horário. Use **Simular leitura do QR**, confirme a presença e confira o registro em **Minha jornada** e **Administração → Membros**.
3. Abra **Versículo do dia**, alterne cor e formato e baixe a arte.
4. Acesse o sino, selecione um horário e salve a preferência.
5. Abra **Perfil → Identidade visual** para conferir a aplicação da marca.

6. Em **Administração → Conteúdo diário**, publique um devocional para 03/01/2027 e confira a atualização na visão do membro.
