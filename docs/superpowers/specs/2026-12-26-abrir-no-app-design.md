# Abrir no aplicativo a partir do link do site

Objetivo: quem recebe `app.andandocomabiblia.com.br` no celular chega ao app nativo com um toque, sem perder o acesso pelo navegador. Visitantes devem entender que podem criar cadastro.

## Abordagens

- **Botão em `/boas-vindas` (escolhida):** abre o app instalado ou a loja. O site não sabe se o app está instalado; o Android decide.
- **Redirecionamento automático para a loja:** economiza um toque, mas leva à loja quem já tem o app e impede o uso do webapp.
- **App Links e Universal Links:** abrem o app sem passar pelo site, mas exigem nova versão nas lojas. Ficam para a etapa 2.

## Etapa 1: site

- Android: "Abrir no aplicativo" usa `intent://`, com a Play Store como alternativa. Navegadores embutidos recebem o link comum da loja.
- iPhone: mesmo botão para a App Store, ligado por `APP_STORE_LIVE` em `src/lib/store-link.ts` após a publicação.
- Computador e membros com sessão: sem mudança de fluxo.
- O botão de entrada passa a ser "Entrar ou criar cadastro", no site e no app.

## Etapa 2: próxima versão do app

- Publicar `/.well-known/assetlinks.json` e `/.well-known/apple-app-site-association`, liberados no `src/proxy.ts`.
- Configurar `intentFilters` e `associatedDomains` em `mobile/app.json` somente para `/`.
- Não capturar `/ebd/presenca/*`: essa tela não existe no app, e o check-in pela câmera do celular deixaria de funcionar.
- Pendência: SHA-256 da chave de assinatura do app, no Play Console.
