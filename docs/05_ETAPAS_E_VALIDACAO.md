# 05 — Etapas e critérios de aceite

## Etapa 1 — Leitura real e progresso

1. Criar base local, migrações e autenticação. Preparar contas locais de administrador e membro com dados demonstrativos.
2. Aplicar a interface do protótipo nas telas de acesso, Início, Planos, Leitura, Salvos, Minha jornada e nas áreas administrativas de planos e membros.
3. Criar rascunho de plano, gerar as entradas da primeira semana, publicar e abrir os capítulos da data no leitor. Permitir selecionar a edição e retomar a posição.
4. Gravar destaques por versículo, salvar com nota e registrar progresso por capítulo. Atualizar o painel do membro e a consulta administrativa após persistir.

**Aceite:**

- O administrador publica a semana e o membro vê apenas os dias publicados. Em 3 de janeiro, abre Gênesis 5, Gênesis 6 e Mateus 2 na ordem esperada.
- O leitor usa a API configurada quando disponível. A edição exibida, a referência e a ordem dos versículos estão corretas. Se a fonte falhar, o app exibe o estado de erro e oferece nova tentativa.
- Destaque, salvamento, nota, posição e conclusão persistem após recarregar e entrar novamente. O capítulo marcado duas vezes continua único. Desmarcar um capítulo pode reabrir um dia que estava completo.
- Uma conta de membro não consulta dados privados de outra conta e não publica conteúdo. O admin autorizado consegue consultar o progresso.
- Plano, leitura e admin seguem a referência de interface em celular e desktop. A navegação e as ações principais continuam acessíveis com teclado.
- Entregar instruções de inicialização, migrações, seed local e verificação. Rodar os testes de permissões, capítulos e persistência. Informar se foi possível validar com o provedor real.

## Etapa 2 — EBD por QR e presença

- Construir administração de encontros, sessões da turma, geração/exibição do QR e fechamento/renovação.
- Retomar o link após autenticação. Validar expiração e revogação no servidor e confirmar a presença do membro na sessão.
- Mostrar histórico pessoal e relatórios com filtros por data e horário. Aplicar unicidade por encontro para o mesmo membro, mesmo com QR de outro horário.
- Testar com dois celulares em um ambiente acessível por rede: QR ativo, QR expirado, QR renovado, presença repetida e tentativa de registrar em outro horário do mesmo encontro. Validar também a leitura do QR com a câmera nativa.

## Etapa 3 — Conteúdo diário e operação da campanha

- Entregar rascunho, prévia, data e publicação de devocional, vídeo e versículo. Incorporar o player e tratar a indisponibilidade.
- Administrar links da comunidade e versões da Bíblia. Gerar a arte compartilhável de feed e Stories.
- Importar o calendário anual depois de revisar a fonte final e validar os 365 dias. Incluir prévia, relatório de linhas inválidas e atualização que preserve a leitura registrada.
- Entregar marcos da jornada e acompanhamento com filtros de acesso segundo os perfis.

## Etapa 4 — Push e validação de lançamento

- Configurar preferências, consentimento, horário, saída do lembrete e comprovação de entrega em HTTPS. Verificar comportamento nos celulares e navegadores suportados pelo projeto.
- Verificar cenário local limpo, migrações, separação de segredos, banco hospedado, observabilidade, restauração e preparação de deploy. Publicar somente após autorização e validação do ambiente escolhido.
