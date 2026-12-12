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

## Phase 1 — Database, authentication, multi-tenancy (next)

| ID    | Task                                                                      | Status  | Depends on                                                               |
| ----- | ------------------------------------------------------------------------- | ------- | ------------------------------------------------------------------------ |
| P1-01 | Supabase project (dev) + credentials in local env                         | BLOCKED | Owner decision: hosted dev project vs. local Supabase CLI (needs Docker) |
| P1-02 | `packages/database`: Drizzle setup, identity/workspace schema, migrations | READY   | P0                                                                       |
| P1-03 | RLS policies for workspace tables + tenant isolation tests                | READY   | P1-02 (tests need P1-01)                                                 |
| P1-04 | `packages/auth`: session helpers, role permissions matrix                 | READY   | P1-02                                                                    |
| P1-05 | Auth screens (sign up, verify, sign in, reset) with `@supabase/ssr`       | BACKLOG | P1-01, P1-04                                                             |
| P1-06 | Workspace create/switch/members/invitations                               | BACKLOG | P1-03, P1-04                                                             |
| P1-07 | Persistent `jobs` table + audit log foundation                            | BACKLOG | P1-02                                                                    |
| P1-08 | Redis for local dev                                                       | BLOCKED | Docker not installed; use a hosted Redis or install Docker               |
