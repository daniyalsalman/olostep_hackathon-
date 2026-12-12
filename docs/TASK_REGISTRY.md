# Task registry

Statuses: BACKLOG · READY · IN_PROGRESS · BLOCKED · IN_REVIEW · TESTING · COMPLETED · REJECTED.
A task is COMPLETED only with verification evidence (see AGENTS.md, definition of done).

## Phase 0 — Repository and product foundation

| ID    | Task                                                                | Status    | Evidence / notes                                                                          |
| ----- | ------------------------------------------------------------------- | --------- | ----------------------------------------------------------------------------------------- |
| P0-01 | Inspect repo, tooling, versions                                     | COMPLETED | Empty repo except specs; Node 24.22, pnpm 10.34; no Docker locally                        |
| P0-02 | pnpm workspaces + Turborepo                                         | COMPLETED | `pnpm-workspace.yaml`, `turbo.json`                                                       |
| P0-03 | Strict TS base config                                               | COMPLETED | `tsconfig.base.json`; `pnpm typecheck` green                                              |
| P0-04 | ESLint + Prettier                                                   | COMPLETED | `@avp/eslint-config`; `pnpm lint`, `pnpm format:check` green                              |
| P0-05 | Next.js app (`apps/web`)                                            | COMPLETED | `next build` OK; `/` and `/api/health`                                                    |
| P0-06 | Worker app (`apps/worker`)                                          | COMPLETED | esbuild bundle; env validation, health, shutdown verified by running `dist/main.js`       |
| P0-07 | Shared packages: shared, config, observability, queue               | COMPLETED | Unit tests: matrix count, env validation, log redaction, payload contract, health timeout |
| P0-08 | Vitest + Playwright                                                 | COMPLETED | Vitest in every package; Playwright smoke spec `apps/web/e2e`                             |
| P0-09 | Env validation + `.env.example`                                     | COMPLETED | `packages/config`                                                                         |
| P0-10 | CI                                                                  | IN_REVIEW | `.github/workflows/ci.yml`; not yet run on GitHub                                         |
| P0-11 | Playwright run locally                                              | COMPLETED | 2/2 smoke tests pass against `next start`                                                 |
| P0-12 | Docs: README, AGENTS, ARCHITECTURE, METHODOLOGY, ADR 0001, registry | COMPLETED |                                                                                           |

## Phase 1 — Database, authentication, multi-tenancy

| ID     | Task                                                                     | Status             | Evidence / notes                                                                                           |
| ------ | ------------------------------------------------------------------------ | ------------------ | ---------------------------------------------------------------------------------------------------------- |
| P1-01  | Supabase project (dev) and credentials                                   | BLOCKED            | Owner will provide keys later                                                                              |
| P1-02  | `packages/database`: Drizzle schema, migrations 0000–0003                | COMPLETED          | Migrations apply on PGlite; `drizzle-kit check` OK. Not yet applied to Supabase                            |
| P1-03  | RLS policies and tenant isolation tests                                  | COMPLETED (PGlite) | 24 DB tests; re-run against Supabase when P1-01 lands                                                      |
| P1-04  | `packages/auth` permission model                                         | COMPLETED          | 9 tests; `app.role_rank` sync test                                                                         |
| P1-04b | `packages/validation`: API envelope, workspace schemas                   | COMPLETED          | 10 tests                                                                                                   |
| P1-04c | `/api/v1` me and workspace endpoints                                     | IN_REVIEW          | Service layer tested end to end on PGlite (10 tests); the live Supabase session path is unverified (P1-01) |
| P1-05  | Auth screens (sign up, verify, sign in, reset) and session-refresh proxy | IN_REVIEW          | Built; Playwright covers redirects, 401s, validation and invalid links. Live email flows need P1-01        |
| P1-06  | Workspace UI: list, create, rename, members (remove/leave)               | IN_REVIEW          | Built on /api/v1; browser-tested only once Supabase sessions exist (P1-01)                                 |
| P1-06b | Invitations: token issuing, email delivery, acceptance                   | BACKLOG            | Needs an email provider decision                                                                           |
| P1-07  | `jobs` table and audit log foundation                                    | COMPLETED (schema) | Writers arrive with the first worker jobs                                                                  |
| P1-08  | Redis for local dev                                                      | BLOCKED            | Owner will provide later                                                                                   |
| P1-09  | `DELETE /api/v1/me` (account deletion)                                   | BACKLOG            | Needs SUPABASE_SECRET_KEY admin API; owners must transfer/delete workspaces first                          |
