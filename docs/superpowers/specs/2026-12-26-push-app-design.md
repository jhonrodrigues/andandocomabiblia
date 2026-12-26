# Push nos apps Android e iOS

Aprovado em 26/12/2026.

**Objetivo:** avisos do painel, EBD e medalhas chegam também nos apps; antes só chegavam pelo navegador.

**Abordagens:** Expo Push (escolhida: um envio atende FCM e APNs, e o app já usa `expo-notifications`); FCM e APNs diretos
(duas integrações e mais segredos no servidor); OneSignal (mais um SDK e fornecedor).

**Desenho**
- O app registra o token Expo em `POST /api/push/subscribe` quando os lembretes estão ligados no aparelho e remove ao desligar ou sair.
- O token fica em `push_subscriptions.endpoint`, com `p256dh` e `auth` vazios: dispensa migração.
- `realSender` escolhe Web Push ou Expo pelo endpoint. `DeviceNotRegistered` expira a inscrição, como o 410 do navegador.
- O lembrete diário continua agendado no aparelho; o servidor não o envia ao app, para não duplicar.

**Fora do escopo:** recibos de entrega do Expo, envio em lotes e escolha de tipos de aviso.
