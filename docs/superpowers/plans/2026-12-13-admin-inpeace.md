# Portal administrativo InPeace Implementation Plan

> **For agentic workers:** Use `executing-plans` or `subagent-driven-development`. Steps use checkbox tracking.

**Goal:** Tornar a conta da carteirinha a única credencial do portal após migração.

**Architecture:** Vínculo único por `id_inpeace` com a conta administrativa. Sessões registram o método. A configuração `ADMIN_INPEACE_ONLY=true` bloqueia o login local e suas sessões antigas.

**Tech Stack:** Next.js, Prisma, PostgreSQL, Vitest e Playwright.

**Spec:** `docs/superpowers/specs/2026-12-13-admin-inpeace-design.md`

## Global Constraints

Usar configuração de IP confiável e chave existentes. Não persistir credenciais externas. Preservar sessão, banco e permissões de membros. Não conceder privilégios por e-mail ou carteirinha ativa.

## Review Focus

E-mails diferentes entre contas; vínculo concorrente; revogação de vínculo; administrador desativado; bloqueio de sessões locais preexistentes.

### 1. Persistência e sessões

- [ ] Em `tests/integration/admin-inpeace.test.ts`, testar rejeição de sessão local em modo exclusivo e preservação de sessão de membro.
- [ ] Adicionar `User.adminInpeaceId` opcional e único e `Session.adminInpeaceId` opcional em `prisma/schema.prisma` e migração aditiva. A sessão só vale enquanto a identidade coincidir com o vínculo atual.
- [ ] Em `src/modules/accounts/session.ts`, registrar o método e rejeitar sessões administrativas locais no modo exclusivo. Validar permissão administrativa e vínculo nas sessões InPeace.

### 2. Login, vínculo e manutenção

- [ ] Testar que conta sem vínculo, sem permissão ou inativa não abre sessão administrativa. Testar que vínculo idempotente mantém e-mails locais intactos e conflito de identidade falha.
- [ ] Implementar login InPeace na rota administrativa existente e validar identidade em `src/modules/accounts/admin-inpeace.ts`. Bloquear senha local no modo exclusivo.
- [ ] Implementar vínculo autenticado no portal, exigindo comprovação da senha local e credenciais externas. Permitir administração explícita de vínculo por operador com capacidade `users:manage`; revogar sessões administrativas quando o vínculo mudar.

### 3. Interface e virada

- [ ] Exibir formulário da carteirinha no portal e vínculo durante transição; esconder entrada local no modo exclusivo.
- [ ] Documentar configuração, validação em janela anônima para cada integrante e recuperação operacional em `docs/06_PORTAL_ADMIN.md`.
- [ ] Executar `npm run lint`, `npm test`, `npm run build` e testes de navegador para o portal.
