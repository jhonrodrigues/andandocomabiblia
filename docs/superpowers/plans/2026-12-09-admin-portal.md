# Admin Portal Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan inline. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Serve member app and staff administration on separate configured hosts with independent sessions, preserving one Next.js service, one database, existing features, and shared credentials.

**Architecture:** `APP_URL` and `ADMIN_URL` define the two trusted hosts. Next.js 16 `proxy.ts` redirects legacy app-host `/admin/*` links to `ADMIN_URL`, rewrites clean portal paths to the existing admin routes, and fails closed when host configuration is absent or invalid. A `SessionSurface` database field and host-only `acb_session` / `acb_admin_session` cookies share user identities/password hashes but keep sessions separate. Admin layouts and APIs use admin-surface session guards and existing capability checks. Portal gets its own responsive shell and root dashboard; member app keeps current shell.

**Tech Stack:** Next.js 16.5 App Router and `proxy.ts`, TypeScript, Prisma 6/PostgreSQL, React 19, existing Playwright/Vitest.

**Spec:** `docs/06_PORTAL_ADMIN.md`

## Global Constraints

- Keep one Next.js application/service and one PostgreSQL database.
- `APP_URL` serves member app; `ADMIN_URL` serves portal. Match exact configured host from request `Host`; do not trust client-supplied `X-Forwarded-Host`.
- Missing/invalid `ADMIN_URL` disables portal routing and never exposes admin pages on the app host.
- Member cookie is host-only `acb_session`; portal cookie is host-only `acb_admin_session`; never set a shared cookie `Domain`.
- Login uses same account email/password; member and admin sessions remain independent; admin login requires `admin:access`.
- Admin pages and APIs enforce surface-specific authentication plus capability authorization on server.
- Preserve app visual identity, member routes, domain data, and in-app EBD QR check-in.
- Admin QR URLs continue to target `APP_URL`.
- No commit, push, deploy, or destructive database operation in this implementation.

## Review Focus

- Missing or malformed `ADMIN_URL` / app host mismatch: host must fail closed, not leak portal on member domain. Test unknown/admin-disabled hosts.
- Cookie confusion: member cookie must not authenticate admin and admin cookie must not authenticate member. Test both session directions and isolated logout.
- Proxy rewrite and legacy redirects: clean portal URLs must map to admin pages without redirect loops, while direct member `/admin/*` moves to admin host. Test root, direct nested routes, query preservation, APIs.
- Admin API host crossing: app-host `/api/admin/*` and admin-host member APIs must be rejected, even with cookies. Test representative read and mutation endpoints.
- Role boundary/navigation: portal sections and server routes honor ADMIN, CONTENT, COORDINATOR, EBD_TEAM capabilities; direct URL cannot bypass. Test role matrix and one member-only account.

---

### Task 1: Host configuration and isolated admin sessions

**Files:**
- Modify: `src/lib/env.ts`
- Modify: `.env.example`, local ignored `.env`
- Modify: `prisma/schema.prisma`
- Create: Prisma migration `session_surface`
- Modify: `src/modules/accounts/session.ts`
- Modify: `src/modules/accounts/guards.ts`
- Create: `src/modules/accounts/admin-session.ts` if focused helpers simplify scope
- Modify: `tests/unit/misc.test.ts` and `tests/integration/etapas.test.ts`

**Interfaces:**
- Produces `SessionSurface = "MEMBER" | "ADMIN"` in Prisma.
- `getSessionUser(surface: SessionSurface = "MEMBER"): Promise<SessionUser | null>` only reads matching cookie and DB surface.
- `startSession(userId, userAgent?, surface = "MEMBER")` / `endSession(surface = "MEMBER")` operate on selected cookie/session surface.
- `requireAdminPageUser(next?)` and `requireAdminApiUser()` require `ADMIN` session; capability helpers accept `Capability` and enforce existing map.
- Host config helper returns normalized hostnames only from valid `APP_URL` and `ADMIN_URL`; admin host disabled if absent/invalid or equal to app host.

- [ ] **Step 1: Write failing session-surface and host-config tests.** Assert each surface uses only its cookie/session, same user can hold two sessions, logout one leaves the other, and absent/equal/invalid admin host disables portal.
- [ ] **Step 2: Run the targeted Vitest tests and confirm they fail for missing surface/config behavior.**
- [ ] **Step 3: Add `SessionSurface` enum/column with default `MEMBER`; implement host-only cookie names and scoped session helpers/guards; add `ADMIN_URL` validation/default-off behavior.**
- [ ] **Step 4: Add `ADMIN_URL=http://admin.localhost:3010` to ignored local `.env` only and blank example setting.** Never expose local credentials.
- [ ] **Step 5: Run migration on local DB, then targeted and full Vitest. Expected: old sessions migrate as MEMBER; scoped session tests pass.**

### Task 2: Host routing, login, and API boundaries

**Files:**
- Modify: `src/proxy.ts`
- Create: `src/app/api/admin/auth/login/route.ts`, `src/app/api/admin/auth/logout/route.ts`
- Modify: `src/components/auth/AuthForm.tsx` or add focused `AdminLoginForm.tsx`
- Create: admin portal login page under existing App Router route groups
- Modify: `src/lib/http.ts` or host helper for API host enforcement
- Modify: all `src/app/api/admin/**/route.ts` handlers to require admin surface guards
- Modify: `playwright.config.ts`, `tests/e2e/etapas.spec.ts`

**Interfaces:**
- Public portal URLs map: `/`→existing admin overview; `/entrar`→dedicated admin login; `/planos`, `/conteudo`, `/comunidade`, `/versoes`, `/ebd`, `/membros`, `/acessos` map to existing admin page route segments, preserving nested suffixes and query.
- App host legacy `/admin`→`ADMIN_URL/`; `/admin/<section>`→`ADMIN_URL/<section>`.
- Admin host `/api/admin/**` stays same-origin; all other `/api/**` returns 404. App host `/api/admin/**` returns 404.
- Admin login uses existing `authenticate`, requires `admin:access`, creates ADMIN session and preserves safe `next`; registration never exists on admin host.

- [ ] **Step 1: Write failing E2E tests for host routing, unknown/missing admin host, legacy redirects, and app/admin API boundaries.** Use `admin.localhost:3010` as admin host in Playwright and member `localhost:3010`.
- [ ] **Step 2: Run these tests and confirm expected routing/auth failures.**
- [ ] **Step 3: Implement exact host matching in `proxy.ts`; block admin pages on app host; rewrite clean portal page URLs; send legacy `/admin/*` to configured admin host; keep auth/static assets functional.**
- [ ] **Step 4: Add portal login/logout routes, role gate, dedicated login page, safe local `next` validation, and surface-specific logout.**
- [ ] **Step 5: Replace admin API session guards with admin-surface guards; enforce origin host policy without trusting forwarded host.**
- [ ] **Step 6: Run targeted E2E plus API authorization integration tests. Expected: same credentials open both sites only after separate login; wrong surface and wrong host fail closed.**

### Task 3: Dedicated portal shell and real navigation

**Files:**
- Modify: `src/app/(app)/layout.tsx`
- Create: portal shell/layout components under `src/components/admin/`
- Modify: `src/components/admin/AdminHead.tsx`
- Modify: admin dashboard and section pages to use portal paths and remove “Voltar ao app” from portal chrome in favor of member-app link/account menu
- Modify: admin client components with hard-coded `/admin/...` paths (`PlanEditor`, `EbdAdmin`, `QrPanel`, `UsersAdmin`, `VersionsAdmin`, `ContentAdmin`)
- Modify: `src/styles/app.css`
- Modify/add: E2E route/nav/permission tests

**Interfaces:**
- `AdminPortalShell({ user, children })` renders brand, staff identity/logout, capability-filtered persistent side nav on desktop and accessible collapsible nav on mobile.
- Nav hrefs use clean portal URLs; selected state derives from internal admin route pathname after rewrite.
- Pages remain existing server-rendered domain screens, wrapped in distinct portal shell; dashboard is `/` on admin host.

- [ ] **Step 1: Add failing E2E assertions: admin host shows portal shell/dashboard; member host does not show admin link; section nav persists and active state follows nested EBD/member routes; mobile nav opens/closes accessibly.**
- [ ] **Step 2: Verify failures.**
- [ ] **Step 3: Make app root layout branch by exact configured host: member shell/session on APP host, portal shell/admin session on ADMIN host. Do not rely on client-only hiding.**
- [ ] **Step 4: Build responsive sidebar and mobile menu preserving existing brand tokens; wire permission-filtered section links, dashboard root, and separate logout.**
- [ ] **Step 5: Convert all admin component links/actions to clean portal paths; make “Voltar ao app” use `APP_URL`.**
- [ ] **Step 6: Run desktop/mobile Playwright route, role, and navigation tests; capture and inspect `/`, `/planos`, `/ebd/:id` at 1440×900 and 390×844.**

### Task 4: Migrations, QR cross-host and operations documentation

**Files:**
- Modify: `src/lib/origin.ts` or dedicated public URL helper to use validated `APP_URL` for QR
- Modify: admin QR page and tests
- Modify: `.env.example`, `README.md`, `docs/06_PORTAL_ADMIN.md`
- Modify: any Docker/EasyPanel config only if existing app requires host/domain documentation (no second service)

**Interfaces:**
- `APP_URL` and `ADMIN_URL` are separate HTTPS URLs in production and distinct hosts; same Next service, same port 3010, same DB.
- QR links always target APP host, never ADMIN host.

- [ ] **Step 1: Write failing test asserting generated QR payload uses APP_URL and portal cookie cannot check-in without member login.**
- [ ] **Step 2: Run targeted test and confirm failure.**
- [ ] **Step 3: Ensure QR URL helper validates APP_URL; retain member in-app scanner path and API.**
- [ ] **Step 4: Document EasyPanel two-domain-to-one-service wiring, required environment, host-preserving proxy requirement, separate cookies, legacy redirects, and local test hosts.**
- [ ] **Step 5: Run full lint, typecheck, unit/integration, E2E, build, Docker build; inspect screenshots and final diff.**
