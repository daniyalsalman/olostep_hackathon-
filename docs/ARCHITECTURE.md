# Architecture

Status: Phase 0 foundation. Updated as phases land. Spec: `plan.md` Parts 4–5, 9.

## Runtime topology

```text
Browser ──► apps/web (Next.js on Vercel)
              │  auth, CRUD, dashboard reads, job creation, job status
              ├──► Supabase Postgres (RLS)  ◄──┐
              └──► Redis / BullMQ (enqueue)    │
                        │                      │
                        ▼                      │
              apps/worker (Node.js on Railway, Docker)
                 Olostep, LLM providers, classification, analytics, reports
```

- PostgreSQL is the authoritative record (including persistent `jobs` rows); BullMQ only executes.
- The web app never calls Olostep or LLM providers and never runs long loops in a request.

## Packages

| Package              | Responsibility                                                                                                                                                  | Depends on           |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- |
| `@avp/shared`        | Domain enums (roles, testing modes, recommendation status, sentiment, prompt categories/cohorts, job states) and pure helpers such as `plannedObservationCount` | —                    |
| `@avp/config`        | Zod env schemas: `publicEnvSchema`, `webServerEnvSchema`, `workerEnvSchema`, `parseEnv`                                                                         | zod                  |
| `@avp/observability` | `createLogger` (Pino, JSON, ISO time, secret redaction)                                                                                                         | pino                 |
| `@avp/queue`         | `QUEUE_NAMES`, retry/backoff defaults, per-queue concurrency, `baseJobPayloadSchema`, payload size guard, `createRedisConnection`                               | bullmq, ioredis, zod |
| `@avp/eslint-config` | Shared flat ESLint config                                                                                                                                       | typescript-eslint    |

| `@avp/database` | Drizzle schema, split migrations, RLS security migration, `withUserContext`, workspace repositories, PGlite test harness (`@avp/database/testing`) | drizzle-orm, postgres |
| `@avp/auth` | Role permission model (`can`, `assertCan`, `canAssignRole`, `canManageMember`) | @avp/shared |
| `@avp/validation` | API envelope, error codes, `parseInput`, request schemas | zod |

`@avp/olostep` (Phase 3) and `@avp/llm-providers` (Phase 6) contain typed external-provider
adapters. The worker owns provider calls; the web app creates authorized jobs and reads
workspace-scoped observations. The Phase 11 strategist currently runs deterministic evidence
analysis in `apps/worker/src/strategist`; recommendation records, observation evidence links and
status history are tenant-scoped in `@avp/database`. It currently covers repeated discovery and
grounded citation gaps. Broader intelligence analysis and analytics remain future work.

## Request path (web API)

`route.ts` (thin) → `requireContext()` (Supabase `getClaims()` → verified user id) →
`features/*/service.ts` (framework-free use cases) → `withUserContext` (RLS as the user) →
repositories. See `SECURITY.md` and `API_CONTRACTS.md`.

## Build model

Internal packages export TypeScript source (`exports: ./src/index.ts`), with no per-package build step.

- Web: Next.js compiles them via `transpilePackages`.
- Worker: `scripts/build.mjs` bundles `src/main.ts` with esbuild, inlining `@avp/*` and keeping
  third-party dependencies external. The Docker image installs prod deps via `pnpm deploy`.
- Tests: Vitest runs TS directly.

See `adr/0001-monorepo-and-build.md`.

## Worker runtime (Phase 0)

`apps/worker/src/main.ts`: validates env (exits 1 naming bad variables), creates the logger and
Redis connection, serves `/health/live` and `/health/ready` (Redis ping, 2s timeout, 503 when
degraded) and shuts down gracefully on SIGINT/SIGTERM. Queue processors are registered as phases
deliver them.

## Queues

Nine queues per spec 9.1 (see `@avp/queue`). Defaults: 5 attempts, exponential backoff from 2s,
completed jobs kept 24h, failed jobs kept 14 days for inspection. BullMQ jobId equals the
`jobs.id` UUID for idempotency.
