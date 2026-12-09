# Andando com a Bíblia 2027 — kit para o Codex

Abra esta pasta como workspace no Codex. O pacote reúne a versão atual do protótipo e a especificação para implementar o web app da Lagoinha Alphaville.

## Como começar

1. Descompacte o ZIP e abra a pasta `Kit_Codex_Andando_com_a_Biblia` no Codex. Se estiver usando este computador e a pasta já estiver disponível, abra-a diretamente.
2. Inicie uma conversa nessa pasta. Cole o conteúdo de [PROMPT_CODEX.md](PROMPT_CODEX.md). O Codex terá o HTML, o guia, as fontes visuais e as especificações ao lado.
3. Quando o app estiver estruturado, preencha os valores reais no arquivo de ambiente local indicado pelo projeto. No ambiente hospedado, configure as mesmas variáveis como segredos do serviço. Mantenha o token da Bíblia fora do prompt, do Git e dos arquivos de referência.
4. Teste com as duas contas locais da primeira entrega. O administrador publica a leitura e o membro lê um capítulo da Bíblia no app, destaca ou salva um versículo e conclui o capítulo. Ao recarregar, o progresso continua salvo e aparece no painel autorizado.

## Onde está cada referência

| Arquivo ou pasta | Uso |
| --- | --- |
| [PROMPT_CODEX.md](PROMPT_CODEX.md) | Texto pronto para colar e iniciar a implementação |
| [docs/01_PRODUTO_E_FLUXOS.md](docs/01_PRODUTO_E_FLUXOS.md) | Escopo do produto, telas, regras e acessos |
| [docs/02_FIDELIDADE_VISUAL.md](docs/02_FIDELIDADE_VISUAL.md) | Critérios de equivalência visual e referências |
| [docs/03_ARQUITETURA_E_INTEGRACOES.md](docs/03_ARQUITETURA_E_INTEGRACOES.md) | API bíblica, PostgreSQL, segurança e operações |
| [docs/04_REUSO_DO_CHURCH.md](docs/04_REUSO_DO_CHURCH.md) | Mapa de arquivos do aplicativo anterior e decisões de reaproveitamento |
| [docs/05_ETAPAS_E_VALIDACAO.md](docs/05_ETAPAS_E_VALIDACAO.md) | Ordem de implementação, testes e critérios de aceite |
| [referencias/visual/Andando_com_a_Biblia_Prototipo.html](referencias/visual/Andando_com_a_Biblia_Prototipo.html) | Fonte principal para o visual e as interações da versão atual, inclusive o painel |
| [referencias/visual/Guia_de_Telas_Original.md](referencias/visual/Guia_de_Telas_Original.md) | Guia que acompanhou o protótipo |
| `referencias/visual/`, `referencias/campanha/` e `referencias/calendario/` | Manual visual, logos, mockups, fontes e materiais da campanha |
| `.env.example` | Nomes sugeridos para as variáveis, com todos os segredos em branco |

**Ordem das referências.** O HTML do protótipo governa a aparência. Os documentos numerados governam a implementação. O manual oficial complementa a marca. A landing e os mockups servem de contexto da campanha.

O uso da Bíblia por API foi confirmado e o token deve ficar no ambiente do servidor. O repositório antigo usa Bolls.life, enquanto a configuração atual menciona um token. O nome do provedor atual, a URL e o formato de autenticação devem vir da integração autorizada. A primeira entrega deve tratar essa diferença explicitamente.
