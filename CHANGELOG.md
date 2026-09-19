# Changelog — HayDev LeadOS

Public product history. Internal development logs live outside the source
repository (kept privately by the maintaining team).

## 0.19.4 — Production Hardening (Dependencies · Windows Build · Strictness · UI Tests)

Hardening round on top of the 0.19.3 security hotfix. No new product
features; no security control was relaxed.

### Dependency / supply-chain

- Removed two UNUSED runtime dependencies, eliminating two vulnerable
  chains without any upgrade: `@mdxeditor/editor` (js-yaml chain) and
  `react-syntax-highlighter` (prismjs chain). Zero imports in `src/`.
- `sharp` 0.34.x → **0.35.4** (libvips/libheif CVEs; API-compatible for
  Next.js image optimization).
- `deepmerge-ts` refreshed in the lockfile; the residual advisory lives in
  the `prisma` CLI chain (`prisma < 8.1`) and is **DEV_ONLY** — the CLI never
  runs in production, where only the generated `@prisma/client` is used.
  `prisma` moved to `devDependencies` to encode that classification.
- `npm audit`: 9 findings (5 high runtime-relevant) → **3, all in the
  dev-only prisma CLI chain**. Zero known CRITICAL/HIGH runtime advisories.

### Windows / cross-platform build

- `build` no longer uses `cp -r` (broken under the Windows bun shell):
  new cross-platform `scripts/package-standalone.ts` (fs.cpSync) copies
  `.next/static` + `public` into the standalone artifact and FAILS the build
  if the output is incomplete (no more silent broken packaging).
- `outputFileTracingRoot` + `turbopack.root` pinned to the project dir —
  an unrelated parent lockfile (e.g. `C:\Users\<user>\package-lock.json`)
  previously made Next nest the standalone output under a workspace path.
- Clean Windows build verified: `rm -rf .next && bun run build` = one
  command, exit 0, flat `.next/standalone/server.js`, boots in production
  mode (demo invariant enforced) and serves the API. CI (Ubuntu) is
  unaffected — the packaging script is process-portable.

### Fonts — deterministic, network-independent builds

- Geist / Geist Mono moved from `next/font/google` (fetched
  fonts.googleapis.com at build time — flaky/blocked networks failed
  `next build`) to the official **`geist` npm package** (SIL-OFL-1.1,
  self-hosted from node_modules). CSS variables unchanged
  (`--font-geist-sans` / `--font-geist-mono`); Armenian UI text continues
  to render via the same system-font fallback as before.

### TypeScript hardening (staged)

- `noImplicitAny: true` (was explicitly false) + `noFallthroughCasesInSwitch:
  true` — 0 new errors (11 implicit-any sites fixed in the leads list,
  automation processor, delivery fan-out).
- Server-side `any` eliminated: `src/lib` + `src/app/api` now have **0**
  `any`/`as any` (auth/session/webhook/Meta/integration boundaries were
  already clean). Remaining `any`s are UI-layer only (~148, typed API client
  migration deferred to a dedicated round).
- Deferred (measured, out of scope): `noUncheckedIndexedAccess` (197 hits),
  `exactOptionalPropertyTypes` (91 hits).

### CSV import — header auto-map

- New centralized `normalizeCsvHeader` + `LEAD_CSV_FIELD_ALIASES`:
  `firstName`, `First Name`, `FIRST_NAME`, `first-name`, `fullname`,
  `surname`, `email address`, `phone number`, `deal value`, … all map
  correctly (previously only snake_case keys matched). Conservative alias
  list — no fuzzy guessing; explicit `mapping` still wins. Formula-injection
  export defenses unchanged and re-tested.

### UI test foundation (previously zero)

- Component tests (Testing Library + happy-dom, bun test): leads table
  render, export wiring (`/api/v1/export`), sanitized-error DOM contract,
  integrations/webhook surface (endpoint visible, **secret never in DOM**,
  SSRF help text), automations list.
- Browser E2E smoke (`e2e/smoke.e2e.ts`, Playwright chromium, run via
  `bunx playwright test`): 12 checks — routes load, lead detail opens,
  legacy webhook API 404, canonical webhook UI, CSV import dialog with
  safe fixture, export download with formula-neutralization assertion,
  zero console errors / page errors / 5xx. QA data uses canary markers and
  self-cleans.

### Regression status

- All v0.19.3 security controls re-verified green (error redaction, CSV
  formula defense, legacy webhook removal, canonical webhook masking, SSRF,
  trusted proxy, reset-token logging, Meta webhook limits, import limits,
  demo-mode boot invariant) — see `tests/security/`.
- Known limitations: prisma-CLI dev-only advisory (no safe fix < 8.1 major);
  `bun run build`'s dev-server script still pipes through `tee` (dev only);
  Playwright suite requires a chromium download on first run.

## 0.19.3 — Final Production Closure & P2 Debt

Maintenance/hardening round: closes everything left open after 0.19.2.
No new product features.

### P2 debt closed

- **Stage semantics** — `PipelineStage.semanticCode`
  (NEW/CONTACTED/QUALIFIED/MEETING/PROPOSAL/NEGOTIATION/OPEN/CUSTOM/WON/LOST)
  with a deterministic migration backfill. Business logic (status
  derivation, `LEAD_QUALIFIED` events, follow-up suggestions, lost
  detection, scoring heuristics) reads the stable semantic code —
  renaming/localizing a stage never changes behavior. Display names are
  purely presentational.
- **CSP hardening** — production Content-Security-Policy is now
  nonce-based (`script-src 'self' 'nonce-…' 'strict-dynamic'`):
  **no `unsafe-eval`, no script `unsafe-inline` in production**. Dev keeps
  the React-Refresh relaxation. Documented residual: `style-src
  'unsafe-inline'` (React inline styles + framework `<style>` blocks have
  no nonce support).

### Reproducibility & database safety

- Generic `db:push --accept-data-loss` removed; the only such entry point
  is the explicit DEV-ONLY `db:dev:push`. Production uses
  `db:migrate:deploy` exclusively (guard-tested).
- Bun pinned to **1.3.14** (CI `bun-version` + `packageManager` field) —
  CI is deterministic, never `latest`.
- Packaged demo is **seed-only**: fresh SQLite → `prisma migrate deploy` →
  deterministic seed. The developer's preview runtime DB is never copied
  into any artifact (guard + hermetic functional tests).
- Rate limiter classified honestly: state lives in the application
  database (WebhookLog rows) — shared across app instances in production
  (external DATABASE_URL), single-instance with SQLite demo/dev;
  non-atomic check-then-insert documented; concurrency pinned by tests.

### Repository hygiene

- Stale fully-merged branch `meta-lead-ads-integration-ae41e` deleted.
- Dependabot added (npm + github-actions, weekly, no auto-merge; every
  update flows through the protected PR + `verify` CI gate).
- GitHub Actions pinning policy documented (major-version tags +
  Dependabot PRs).
- History audit re-run: only previously documented TEST-ONLY values in
  historic commits; no new secrets; PAT rotation still an owner action.

## 0.19.2 — Production Security & Release Hardening

Security and release-engineering round. No new product features.

### Security (P0)

- **Tenant guards** — central server-side validation of every foreign ID
  (member/lead/source/pipeline/stage/tag/custom field) before any write;
  foreign IDs are indistinguishable from missing ones (404).
- **Membership source of truth** — authorization uses
  `OrganizationMember(status=ACTIVE)` exclusively; `User.organizationId` /
  `User.role` remain cache pointers. Assignments, notifications, automations
  and deliveries re-validate recipients through the same path.
- **Public ingestion lockdown** — `POST /api/v1/leads/ingest` accepts only a
  strict `ExternalLeadPayload` (no force/ownerId/stageId/sourceId/priority/
  tags/meta/…), authenticates via per-source hashed bearer credentials
  (`lsrc_…`, SHA-256 stored, one-time reveal, rotation, disable), resolves
  the organization server-side, logs redacted field names only, and applies
  a durable DB-backed per-source rate limit.
- **Meta routing invariant** — one Meta Page → one organization, enforced by
  a DB unique; deterministic `resolveMetaPageRoute`; forged payload org ids
  ignored.
- **Deployment safety** — production Caddy config is a fixed proxy (no
  user-controlled ports); the preview runtime DB is never packaged into
  production builds; production boot fails fast without `DATABASE_URL`.

### Database & release engineering

- Runtime DB untracked; demo is fully reproducible from source
  (`prisma/migrations/0_init` + deterministic seed incl. the Meta demo).
- `db:migrate:deploy` for production; `db push` demoted to dev-only.
- `verify` script + GitHub Actions CI (install → prisma gates → migrations →
  tests → typecheck → lint → build), no continue-on-error.
- Unused dependencies removed (next-auth, z-ai-web-dev-sdk, next-intl).
- `SECURITY.md`, `Caddyfile.production` / `Caddyfile.dev`, `.env.example`.

## 0.19.1 — Meta Lead Ads (v0.19 hardening)

- Graph API v26.0 default; explicit 503 when OAuth is unconfigured.
- `claimedAt`-based stale worker reclaim; `Lead(organizationId, externalId)`
  index; `LEAD_INGESTED` i18n; `.env` untracked, `.env.example` introduced.

## 0.19.0 — Meta Lead Ads Integration

- Full connector: OAuth, page subscription, durable webhook events with
  signature verification, worker-side Graph fetch, field mapping, canonical
  `ingestLead()` → `LEAD_INGESTED` → SLA/automation/notification downstream,
  crash recovery, replay idempotency, demo provider (zero network).

## 0.17.0 — Production Auth (multi-tenant)

- DB-validated sessions, OrganizationMember roles, invite flow, audit log,
  per-user settings, demo/production mode separation.

## 0.16.0 — Worker Infrastructure & Delivery Layer

- Production scheduler, worker leases + durable runs, automation retries
  with action-level idempotency, email/Telegram/webhook deliveries with
  SSRF validation, centralized error taxonomy.

## 0.15.0 — Automation Engine

- WHEN → IF → THEN rules as a second consumer of the domain event store;
  whitelisted actions; loop protection; dry-run; execution history.

## 0.14.0 — Event Engine & Notification Center

- Durable domain events, notification projection with per-user preferences,
  resolution service, notification center UI.

## ≤ 0.13 — Core CRM

- Leads, pipeline, tasks, inbox, SLA layers (first response / follow-up /
  stage inactivity), analytics, team, settings, i18n (hy/ru/en).
