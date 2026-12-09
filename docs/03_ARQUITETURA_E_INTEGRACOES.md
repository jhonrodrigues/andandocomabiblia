# 03 — Arquitetura e integrações

## Base de aplicação sugerida

- Next.js App Router e TypeScript para o web app e as rotas de servidor. Reuse uma base compatível se a pasta já tiver uma aplicação.
- PostgreSQL próprio com Prisma, migrações versionadas e Docker Compose para o desenvolvimento local. Separe seed de demonstração de importação de campanha e de provisionamento de produção.
- Organize o código por domínio: conta e permissões, leitura, provedor bíblico, editorial, EBD e notificações. Separe componentes visuais e integração com dados. Reserve `referencias/` para os arquivos de design e documentação.
- Proteja rotas e operações com autenticação e autorização no servidor. Valide a identidade pela sessão. O membro acessa os próprios dados. A coordenação recebe somente o escopo concedido. Mantenha a aplicação e a base independentes do Church. Qualquer migração de dados reais é um trabalho separado.

## API da Bíblia

**Confirmado pelo responsável do projeto:** a Bíblia é oferecida por API e o token vai no ambiente do servidor. Os nomes sugeridos estão no `.env.example`. URL, método de autenticação, identificadores de edição e formatos reais de resposta devem corresponder ao contrato do provedor validado. O Church antigo usa Bolls.life e, no código inspecionado, faz a chamada sem enviar token. Essa integração é uma fonte de lógica reutilizável.

| Operação | Contrato interno sugerido |
| --- | --- |
| Listar edições | Levar em conta fonte, código original, nome, idioma, ativação, padrão e informações de uso. |
| Listar livros | Retornar identificador canônico, código do provedor, nome, testamento e número de capítulos. |
| Abrir capítulo | Retornar edição, referência, capítulo e versículos numerados em ordem. |
| Retomar capítulo | Persistir posição por membro. Abrir a versão registrada se disponível, com edição padrão como alternativa. |
| Compartilhar e salvar | Preservar a edição e a referência. Aplicar as condições já combinadas para a edição e a origem configurada. |

- Credenciais ficam no servidor, sem prefixo `NEXT_PUBLIC_`, código cliente, logs, mensagens de erro ou arquivos versionados. Documente como configurar cada valor e ignore arquivos locais de segredo mantendo só o modelo no repositório.
- Valide configuração e formato de resposta. Normalize texto antes de renderizar e trate erros, indisponibilidade, limites e tempo de resposta com mensagens para o membro. Preserve referências úteis quando o provedor estiver indisponível.
- Quando permitido pela configuração da edição, separe cache de livros e capítulos de dados pessoais. Chaveie por provedor, edição, livro e capítulo. Respeite a desativação de uma edição também nos caminhos com cache.
- Testes com respostas controladas devem ser independentes do serviço externo. Use um teste de integração com a configuração real para verificar livros e um capítulo. Se o token ou o contrato não estiver disponível na máquina, sinalize essa verificação como pendente e mantenha navegáveis as telas e os fluxos independentes.

## Modelo de dados funcional

| Área | Dados e relações |
| --- | --- |
| Contas | Usuário, sessão, perfis e permissões. Acesso administrativo validado no servidor. |
| Campanha | Plano, revisão publicada, data do plano e capítulos estruturados. Referências por livro e número de capítulo. |
| Progresso | Marcações individuais associadas ao membro e ao item do plano. Unicidade no banco e operações repetíveis sem duplicar. Conclusão do dia derivada das marcações. |
| Leitor | Posição, versão preferida, destaques, versículos salvos e notas. As marcações do plano, os destaques de versículo e os favoritos são registros separados. |
| Conteúdo | Estado editorial, data de publicação, devocional, vídeo, versículo diário e link da comunidade. |
| EBD | Encontro, sessão por data e horário, QR expirável/revogável, presença única por membro e encontro e rastreio das operações da equipe. |
| Push | Preferência, horário, inscrição por dispositivo e controle de envios para evitar notificações repetidas. |

Use `America/Sao_Paulo` para a data editorial, o calendário e a abertura das turmas. Armazene instantes de publicação, presença e auditoria de forma consistente. Revise também limites do ano, histórico após revisão de plano e sessões simultâneas da EBD.
