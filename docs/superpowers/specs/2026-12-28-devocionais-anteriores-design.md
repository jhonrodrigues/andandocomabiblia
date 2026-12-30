# Devocionais anteriores

## Objetivo

Membros pediram para ver os devocionais de outros dias. O membro passa a escolher um dia anterior em uma lista e rever a jornada completa (versículo, vídeo, reflexão e oração), no site e no app.

Rever não conta: só o devocional do dia pode ser concluído, registrado e valer para medalhas.

## Fora do escopo

- Concluir dia atrasado, ou marcar na lista o que foi concluído ou visto.
- Mostrar dias futuros.
- Busca, filtro, calendário e paginação.

## Abordagens

1. **Lista de dias anteriores (escolhida).** A pessoa encontra pelo título e só vê dias com conteúdo. Exige uma tela nova no site e no app e uma consulta nova.
2. Setas de dia anterior e próximo dentro do devocional. Menos código, mas dias distantes exigem muitos toques, e as setas disputam espaço com os botões de etapa.
3. Calendário do mês. Bom para quem sabe a data, mas não mostra títulos e é o mais trabalhoso.

## Comportamento

- **Entrada:** link "Devocionais anteriores" no Início, abaixo do cartão do dia. Aparece mesmo quando o conteúdo de hoje ainda não foi publicado.
- **Lista:** em `/devocional/anteriores`, do mais recente ao mais antigo, só datas antes de hoje com algum conteúdo publicado. Cada item mostra a data por extenso e o título da reflexão; na falta dela, o do vídeo, da oração ou do versículo, nessa ordem. Sem itens, mostra uma mensagem de lista vazia.
- **Jornada antiga:** `/devocional/hoje?data=AAAA-MM-DD` reutiliza a tela atual, com estas diferenças:
  - a data aparece no lugar de "Devocional de hoje", inclusive nos textos de acessibilidade e no fim do texto;
  - a última etapa mostra "Fechar" no lugar de "Concluir". O botão e o gesto final voltam à lista sem chamar `/api/devotional/complete`;
  - o "×" também volta à lista;
  - "Criar imagem para compartilhar" não aparece, porque `/versiculo` usa o versículo de hoje.
- **Vídeo:** curtir, salvar e comentar continuam disponíveis, como já ocorre ao abrir um vídeo antigo.
- **Datas:** ausente, inválida, de hoje ou futura abre a jornada de hoje no site. No app, `/api/daily` já troca data futura por hoje. Data passada sem conteúdo mostra um aviso de indisponível.

## Construção

- Uma função em `src/modules/content/service.ts` lista data e título dos dias publicados antes de hoje. Não carrega textos nem imagens.
- A página do site usa a função direto; o app usa `GET /api/daily/history`, que exige login.
- `DailyJourney` (site) e `Journey` (app) recebem a indicação de dia anterior. A prévia do portal não muda.
- Sem migração de banco e sem dependência nova.

## Verificação

- Integração: a lista exige login, segue a ordem, exclui hoje, futuro e rascunho, e escolhe o título certo.
- E2E: abrir um dia anterior pela lista, chegar ao fim, fechar, voltar à lista e confirmar que nenhuma conclusão foi gravada.
- `lint`, `test` e `build` do projeto; app conferido no emulador.
