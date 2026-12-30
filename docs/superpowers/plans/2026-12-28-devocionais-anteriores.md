# Devocionais anteriores: plano

**Desenho:** `docs/superpowers/specs/2026-12-28-devocionais-anteriores-design.md`

**Regra central:** dia anterior nunca chama `/api/devotional/complete`.

1. **Servidor**
   - `listPastDays(today: string): Promise<{ date: string; title: string }[]>` em `src/modules/content/service.ts`.
   - `GET /api/daily/history` devolve `{ items }` e exige login.
   - `GET /api/daily` ganha `past: boolean`, para o app não depender do relógio do aparelho.
   - Teste em `tests/integration/daily-history.test.ts`: ordem, título escolhido, sem hoje, futuro ou rascunho; 401 em `app-endpoints.test.ts`.
2. **Site**
   - Página `/devocional/anteriores`, link no Início e `?data=` em `/devocional/hoje`.
   - `DailyJourney` recebe `past?: boolean`.
   - Teste em `tests/e2e/daily-history.spec.ts`: lista, jornada, fechar pelo botão e pelo "×", nenhuma conclusão gravada, data futura volta para hoje, data sem conteúdo avisa.
3. **App**
   - Tela `devocional/anteriores`, link no Início, `?data=` em `devocional/hoje` e `past` em `Journey`.
4. **Fechamento**
   - `docs/01_PRODUTO_E_FLUXOS.md`, `lint`, `typecheck` (site e app), `test`, `build`, e2e das jornadas.
