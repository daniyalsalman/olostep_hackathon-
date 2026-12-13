# AI Visibility Intelligence Platform

Multi-tenant SaaS that measures how businesses appear in AI-generated answers: mentions vs. real
recommendations, competitors surfaced instead, cited sources and trends. Olostep provides web
intelligence; LLM providers are measured directly.

Specs: [docs/plan.md](docs/plan.md) (master spec) and [docs/tech_stack.md](docs/tech_stack.md).
Architecture: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Progress: [docs/TASK_REGISTRY.md](docs/TASK_REGISTRY.md).

## Layout

| Path                     | What                                                      |
| ------------------------ | --------------------------------------------------------- |
| `apps/web`               | Next.js App Router: UI and lightweight route handlers     |
| `apps/worker`            | Node.js BullMQ worker: all long-running/external work     |
| `packages/shared`        | Domain enums and pure helpers (no runtime deps)           |
| `packages/config`        | Zod-validated environment schemas per runtime             |
| `packages/observability` | Pino logger with secret redaction                         |
| `packages/queue`         | Queue names, retry defaults, job payload contracts, Redis |
| `packages/eslint-config` | Shared flat ESLint config                                 |

## Olostep usage/ How we Used Olostep? 

Olostep provides web intelligence through a server-side REST client used by BullMQ workers.
The agent uses Map, Scrape, Crawl and Batch to discover and process business website content, and Search to discover competitors.
Answer provides source-backed structured research, while Monitor enables recurring web monitoring.
The web app creates authorized jobs and stores the results with workspace ownership, usage and cost metadata.


## Requirements

- Node.js 24 (see `.nvmrc`), pnpm 10 (`corepack enable`)
- Redis for running the worker (e.g. `docker run -p 6379:6379 redis:7`)

## Commands

```bash
pnpm install
pnpm dev            # web on :3000, worker with health on :8081
pnpm typecheck
pnpm lint
pnpm test           # unit tests (Vitest)
pnpm build          # production builds of web and worker
pnpm test:e2e       # Playwright; run after `pnpm build` (first time: pnpm --filter @avp/web exec playwright install chromium)
pnpm check          # everything CI runs, except e2e
```

Environment: copy `.env.example` to `cd C:\Users\daniy\Downloads\olostep_hackathon-

corepack enable
corepack prepare pnpm@10.34.9 --activate
pnpm install --frozen-lockfile
pnpm dev` and `apps/worker/.env`. The worker
refuses to start with invalid configuration and names the offending variables.

Worker health: `GET :8081/health/live` (process up) and `GET :8081/health/ready` (Redis reachable,
503 otherwise).
