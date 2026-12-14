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
| P1-06b | Invitations: token issuing, email delivery, acceptance                   | COMPLETED (PGlite) | Resend sender (falls back to a copyable link); hashed tokens; `app.accept_invitation`; DB + service tests  |
| P1-07  | `jobs` table and audit log foundation                                    | COMPLETED          | Written by `app.request_business_research` and the research worker                                         |
| P1-08  | Redis for local dev                                                      | BLOCKED            | Owner will provide later                                                                                   |
| P1-09  | `DELETE /api/v1/me` (account deletion)                                   | BACKLOG            | Needs SUPABASE_SECRET_KEY admin API; owners must transfer/delete workspaces first                          |

## Phase 2 — Business profiles

| ID    | Task                                                                                                | Status             | Evidence / notes                                           |
| ----- | --------------------------------------------------------------------------------------------------- | ------------------ | ---------------------------------------------------------- |
| P2-01 | Business schema (locations, services, products, aliases, identifiers, versioned snapshots) with RLS | COMPLETED (PGlite) | Migrations 0005–0007; source/confidence on every child row |
| P2-02 | Business API (`/workspaces/:id/businesses`, versions)                                               | COMPLETED (PGlite) | Service tests end to end; inferred rows survive user edits |
| P2-03 | Onboarding wizard, profile and edit screens                                                         | IN_REVIEW          | Browser-verified only once Supabase sessions exist (P1-01) |

## Phase 3 — Olostep web intelligence

| ID    | Task                                                                                                    | Status                    | Evidence / notes                                                               |
| ----- | ------------------------------------------------------------------------------------------------------- | ------------------------- | ------------------------------------------------------------------------------ |
| P3-01 | `packages/olostep` typed REST client (scrape, map, crawl, batch, retrieve, answers, monitors, webhooks) | COMPLETED (mocked HTTP)   | 21 tests; ADR 0002. Live API unverified until OLOSTEP_API_KEY is provided      |
| P3-02 | `discovered_urls`, `crawled_pages`, `jobs.business_id`; member read-only RLS                            | COMPLETED (PGlite)        | Migrations 0008–0010; research repository tests                                |
| P3-03 | Business research processor (map → key pages → scrape → inferred social identifiers)                    | COMPLETED (fake provider) | 9 worker tests; permanent vs retryable failures; never edits user data         |
| P3-04 | `POST/GET /workspaces/:id/businesses/:businessId/research` and BullMQ producer                          | COMPLETED (PGlite)        | Idempotent: in-flight job reused and BullMQ jobId = jobs.id. 503 without Redis |
| P3-05 | Research status panel on business profile (polling)                                                     | IN_REVIEW                 | Needs live Redis + worker + Olostep for an end-to-end run                      |
| P3-06 | LLM extraction of services/description/locations from scraped pages                                     | BACKLOG                   | Arrives with the LLM provider layer (Phase 6)                                  |
| P3-07 | Olostep webhook endpoint and usage events                                                               | BACKLOG                   | Research uses synchronous map/scrape; webhooks are needed for crawls/batches   |

## Phase 4 — Competitor discovery and management

| ID    | Task                                                                                       | Status                    | Evidence / notes                                                                                                                                                                   |
| ----- | ------------------------------------------------------------------------------------------ | ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P4-01 | `competitors`, `competitor_observations`; admin write / member read RLS; provenance locked | COMPLETED (PGlite)        | Migrations 0011–0012; users cannot forge `inferred` rows; unique name/domain per business                                                                                          |
| P4-02 | Generic `app.request_business_job` (role per job type, in-flight reuse)                    | COMPLETED (PGlite)        | Replaces `app.request_business_research`; research and discovery share it                                                                                                          |
| P4-03 | Discovery processor: Olostep search → recurring business domains → `suggested` + evidence  | COMPLETED (fake provider) | Needs ≥2 independent queries per candidate; directories/social excluded by host, path and title; blank Olostep titles fall back to HTML `<title>`/Markdown H1; never auto-approves |
| P4-04 | Competitor CRUD + discovery API                                                            | COMPLETED (PGlite)        | Service tests: role checks, 409 duplicates, 404 for outsiders, idempotent enqueue                                                                                                  |
| P4-05 | Competitors panel on business profile (suggested review, tracked list, add/remove)         | IN_REVIEW                 | Needs live Redis + worker + Olostep for discovery end to end                                                                                                                       |
| P4-06 | Competitor visibility comparison                                                           | BACKLOG                   | Depends on monitoring and analytics (Phases 7–9)                                                                                                                                   |

## Phase 5 — Prompt intelligence

| ID    | Task                                                                                      | Status             | Evidence / notes                                                                                       |
| ----- | ----------------------------------------------------------------------------------------- | ------------------ | ------------------------------------------------------------------------------------------------------ |
| P5-01 | `prompts` table: lifecycle, DB-managed versioning/approval stamps, case-insensitive dedup | COMPLETED (PGlite) | Migrations 0013–0014; users can only insert `manual` prompts                                           |
| P5-02 | Template prompt generation with explainable priority (not search volume)                  | COMPLETED          | Worker queue `prompt-intelligence`; drafts need approval; 24 worker tests                              |
| P5-03 | Prompts API: list/add/edit/delete, bulk status, generate                                  | COMPLETED (PGlite) | Analyst+ manage; 409 duplicates; idempotent generation job                                             |
| P5-04 | Prompt library page (review drafts, approve all, pause, add custom)                       | IN_REVIEW          | Built and type-checked; needs live Redis + worker for generation end to end                            |
| P5-05 | LLM-assisted prompt generation                                                            | COMPLETED          | Optional worker provider setting; validates output, recalculates priority and stores drafts; mock test |

## Phase 6 — LLM provider integration

| ID    | Task                                                | Status                      | Evidence / notes                                                                                        |
| ----- | --------------------------------------------------- | --------------------------- | ------------------------------------------------------------------------------------------------------- |
| P6-01 | Common adapter contract and Zod provider boundaries | COMPLETED                   | `@avp/llm-providers`; normalized response and capability schemas                                        |
| P6-02 | OpenAI Responses adapter                            | COMPLETED (mocked response) | Web Search tool, citations, usage and approximate user location normalized; live key not verified       |
| P6-03 | Anthropic Messages adapter                          | COMPLETED (mocked response) | Web Search tool, citations, usage and approximate user location normalized; live key not verified       |
| P6-04 | Gemini Gen AI adapter                               | COMPLETED (mocked response) | Interactions API, Google Search grounding, annotations and usage normalized; live key not verified      |
| P6-05 | Testing modes and capability reporting              | COMPLETED                   | Requested mode remains distinct from observed search/grounding; Gemini reports no geo-context support   |
| P6-06 | Citation normalization and usage capture            | COMPLETED                   | Adapter normalization tests cover URL citations and token usage                                         |
| P6-07 | Model pricing and provider cost estimates           | BACKLOG                     | Exact rates and grounded-search fees vary by model/provider; no pricing registry implemented            |
| P6-08 | Provider retries, worker execution and idempotency  | IN_REVIEW                   | BullMQ retries; successful results survive retries; provider-specific rate limits not yet implemented   |
| P6-09 | Observation persistence, RLS and request API        | COMPLETED (PGlite)          | Migrations 0015–0017; approved prompts only; job payload IDs only; tenant/read and idempotency tests    |
| P6-10 | Provider health and availability reporting          | BACKLOG                     | Startup configuration is logged safely; no live provider health check endpoint                          |
| P6-11 | Live provider integration tests                     | BLOCKED                     | Requires OpenAI, Anthropic and Gemini credentials; mocked tests do not establish live API connectivity  |
| P6-12 | Phase 6 regression and package checks               | IN_REVIEW                   | Full workspace typecheck, lint, tests and build pass; live Supabase/Redis/provider verification remains |

Phase 6 is not complete until pricing/health work is resolved, configured providers pass live smoke tests,
and full workspace checks pass. Supabase and Redis end-to-end verification is also still pending.

## Phase 7 — Monitoring orchestration

| ID    | Task                                                                                | Status                    | Evidence / notes                                                                                    |
| ----- | ----------------------------------------------------------------------------------- | ------------------------- | --------------------------------------------------------------------------------------------------- |
| P7-01 | `monitoring_configs`, `monitoring_runs`; observations linked to run + repetition    | COMPLETED (PGlite)        | Migrations 0018–0019; frozen config snapshot + hash; one run per business per sampling slot         |
| P7-02 | Run functions: request (request-key idempotent), cancel, retry failed tasks         | COMPLETED (PGlite)        | Admin-only; 22023 unconfigured / no approved prompts; 55000 invalid state                           |
| P7-03 | Run processor: matrix execution, skip done tasks, cancel checks, partial completion | COMPLETED (fake provider) | Queue `monitoring-runs` (new, additive); successes never discarded; geo context passed to providers |
| P7-04 | Scheduler (daily/weekly/monthly) with deterministic slots                           | COMPLETED (PGlite)        | 60 s worker tick; missed slots skipped; skipped slots logged                                        |
| P7-05 | Monitoring API + page (config, run now, progress, cancel, retry, answers)           | IN_REVIEW                 | Needs live Redis, worker and provider keys end to end                                               |
| P7-06 | Usage limits / plan-based frequency limits                                          | BACKLOG                   | Module 18/19                                                                                        |

## Phase 8 — Classification (entities, recommendation, sentiment, citations)

| ID    | Task                                                                                       | Status             | Evidence / notes                                                                               |
| ----- | ------------------------------------------------------------------------------------------ | ------------------ | ---------------------------------------------------------------------------------------------- |
| P8-01 | `observation_entities`, `observation_citations`; RLS; analyst corrections preserved        | COMPLETED (PGlite) | Migrations 0020–0021; reprocessing never overwrites human corrections                          |
| P8-02 | Deterministic stage A classifier (`deterministic-1`): names, aliases, domains, word bounds | COMPLETED          | Short aliases → ambiguous; positions only from numbered lists; excerpt + reason on every label |
| P8-03 | Citation normalization and source typing (business / competitor / third party)             | COMPLETED          | URL canonicalization and dedupe; no causal claims                                              |
| P8-04 | Classification inside monitoring runs (`processing_results` state)                         | COMPLETED (fake)   | Version-aware: only unclassified observations processed                                        |
| P8-05 | Run detail shows labels, evidence and sources; correction API                              | IN_REVIEW          | `PATCH /workspaces/:id/observation-entities/:entityId` (analyst+)                              |
| P8-06 | Stage B contextual LLM classification + evaluation dataset                                 | BACKLOG            | Refine low-confidence results with structured LLM output                                       |

## Phase 9 — Visibility analytics

| ID    | Task                                                                                    | Status             | Evidence / notes                                                                         |
| ----- | --------------------------------------------------------------------------------------- | ------------------ | ---------------------------------------------------------------------------------------- |
| P9-01 | Pure metrics engine (`metrics-1`): mention, recommendation, shortlist, SoV, top-3, etc. | COMPLETED          | `@avp/shared` metrics.ts; failed/unclassified excluded; sample sizes; small-sample flag  |
| P9-02 | Competitor metrics on identical responses, overlap, prompt performance, cited domains   | COMPLETED          | 4 unit tests                                                                             |
| P9-03 | `GET /businesses/:id/visibility` segmented by mode / cohort / provider / period         | COMPLETED (PGlite) | Defaults: model-only + non-branded; cohorts/modes never merged                           |
| P9-04 | Visibility snapshots (materialized) and composite score                                 | BACKLOG            | Computed on read for MVP sizes (≤5,000 observations); composite deferred per methodology |

## Phase 10 — Dashboard

| ID     | Task                                                                                                   | Status    | Evidence / notes                                                                                                                                                                                |
| ------ | ------------------------------------------------------------------------------------------------------ | --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P10-01 | Visibility dashboard: tiles with definitions + sample, trend, providers, competitors, prompts, sources | IN_REVIEW | Built and type-checked; rendered from live OpenRouter observations in Chromium (2026-12-14) with tiles, trend, provider/competitor tables, per-prompt table and sources; awaiting design review |

## Phase 11 — AI Visibility Strategist (initial deterministic core)

| ID     | Task                                                                                     | Status             | Evidence / notes                                                                                                                                                                                                                                                                                                                                                                                                   |
| ------ | ---------------------------------------------------------------------------------------- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| P11-01 | Tenant-scoped recommendations, observation evidence, status history and RLS              | COMPLETED (PGlite) | Migrations 0022–0023; analyst role checks, evidence provenance and lifecycle transition tests                                                                                                                                                                                                                                                                                                                      |
| P11-02 | ID-only strategist job request, idempotency and `agent-analysis` worker                  | COMPLETED (PGlite) | Deterministic worker; repeat-run analysis and evidence persistence tests                                                                                                                                                                                                                                                                                                                                           |
| P11-03 | Discovery-gap and grounded-citation-gap analyzers                                        | COMPLETED (PGlite) | Shared metrics; successful classified observations in ≥2 completed runs; findings segmented by prompt/provider/mode; evidence-linked                                                                                                                                                                                                                                                                               |
| P11-04 | Recommendations API and user review panel                                                | IN_REVIEW          | Read, generate, approve, dismiss, start and complete; full workspace checks pass                                                                                                                                                                                                                                                                                                                                   |
| P11-05 | Integrate monitoring, classifications and visibility metrics; evaluate candidate quality | IN_REVIEW          | Loader and analyzer integrated; thresholds covered by unit tests; no labeled precision evaluation yet                                                                                                                                                                                                                                                                                                              |
| P11-06 | Live Supabase/Redis/provider end-to-end verification                                     | IN_PROGRESS        | 2026-12-14: full authenticated UI walkthrough on the revamped Atelier shell against live Supabase — sign-in, businesses, overview, visibility, platforms, prompts, monitoring "Run now" (real OpenRouter run, 3/3 answers), competitors, sources, recommendations, reports generate → view → CSV/PDF export, observations, web intelligence, usage, notification preferences, settings, business edit/new, light/dark toggle; no console or 5xx errors. Still unverified: a live Olostep job and real Resend delivery (stub sender only) |

The initial strategist slice is not Phase 11 complete. Its findings are deterministic signals from
observed answers, not population-wide rankings or proof of causation. Review `PHASE_11_STRATEGIST_PLAN.md`
and ADR 0003 for the agreed scope and extension criteria.

## Phase 12 — Reports (Module 16)

| ID     | Task                                                                                  | Status                   | Evidence / notes                                                                                                                                                                                                                                                                      |
| ------ | ------------------------------------------------------------------------------------- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P12-01 | `reports` table, RLS, `app.request_report` (analyst+, bounded period)                 | COMPLETED (PGlite)       | Migrations 0024–0025; write-once snapshot, tenant isolation and role tests                                                                                                                                                                                                            |
| P12-02 | Pure snapshot builder (7 report types, segments never merged) + CSV export            | COMPLETED                | `@avp/shared` reports.ts; 4 unit tests incl. CSV escaping / formula injection                                                                                                                                                                                                         |
| P12-03 | `reporting` worker                                                                    | COMPLETED (PGlite)       | Idempotent on redelivery; failures mark report failed on final attempt                                                                                                                                                                                                                |
| P12-04 | Reports API, list/generate page, report view, CSV/JSON export, print view, server PDF | COMPLETED (live browser) | Service tests pass, including reopening the generated PDF (`pdf-lib`); re-exercised in Chromium on the revamped UI (2026-12-14): generate from the UI, report view with metrics, CSV export (46 lines, header `mode,cohort`), PDF export (≈3.6 KB, `application/pdf`), print view |
| P12-05 | Scheduled reports, server-side PDF export and email delivery                          | COMPLETED (live DB)      | Migrations 0030–0031 applied live; scheduler tick created a report and advanced the schedule; `report_ready` notification fanned out with report links and "Open report" CTA. Resend delivery not sent (rendered with a stub sender)                                                  |
| P12-17 | Scheduled-report API and reports-page controls (add, pause/resume, remove)            | COMPLETED (browser)      | Add, pause, resume and remove exercised in Chromium against live Supabase; API returned the expected DTOs after each step. 2026-12-14: full UI walkthrough re-ran reports page and exports cleanly                                                                                    |

## Phase 12b — Notifications and alerting (Module 17)

| ID     | Task                                                                          | Status             | Evidence / notes                                                                                                                                                                           |
| ------ | ----------------------------------------------------------------------------- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| P12-06 | Notifications, preferences, alert thresholds; recipient-only RLS              | COMPLETED (PGlite) | Migrations 0026–0027; dedup per (user, key); preference privacy and admin-only threshold tests                                                                                             |
| P12-07 | Run-comparison alert detector (declines, competitor gains, dropped queries)   | COMPLETED          | `@avp/shared` alerts.ts; min-sample + change thresholds; segments never merged; 4 unit tests                                                                                               |
| P12-08 | Worker: evaluate after every run, fan-out, email delivery on scheduler tick   | COMPLETED (PGlite) | Never fails a run; Resend when configured, otherwise `skipped`                                                                                                                             |
| P12-09 | API, header bell, preferences page, alert-threshold card                      | IN_REVIEW          | Service tests pass; header bell (3 unread), notification-preferences page and monitoring alert-threshold card viewed live in Chromium on 2026-12-14 (preference saving not exercised live) |
| P12-10 | New-competitor, source-change, factual-error and usage alerts; Slack/webhooks | BACKLOG            | Types reserved in `NOTIFICATION_TYPES`; producers not wired yet                                                                                                                            |

## Phase 12c — Usage and cost management (Module 18)

| ID     | Task                                                                | Status             | Evidence / notes                                                                                                                                                           |
| ------ | ------------------------------------------------------------------- | ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P12-11 | `usage_events`, `workspace_limits`, RLS (analyst read, admin write) | COMPLETED (PGlite) | Migrations 0028–0029; idempotent recording; provider-reported cost preferred over estimate                                                                                 |
| P12-12 | Pricing configuration separate from logic; run preflight estimate   | COMPLETED          | `@avp/shared` pricing.ts; unit tests                                                                                                                                       |
| P12-13 | Record LLM usage on observation save; Olostep usage via job context | COMPLETED (PGlite) | `AsyncLocalStorage` job context in the queue adapter; no IDs threaded through provider calls                                                                               |
| P12-14 | Budget / per-run request limit enforcement and usage alerts         | COMPLETED (PGlite) | Checked before a run's first request; alert once per month per level                                                                                                       |
| P12-15 | Usage API, forecast, limits, usage page                             | IN_REVIEW          | Service tests pass; usage page rendered live in Chromium on 2026-12-14 (6 requests, $0.0013 estimated, weekly forecast, budget controls); saving limits not exercised live |
| P12-16 | Business-level budgets, provider-level limits, concurrency caps     | BACKLOG            | Workspace-level budget and per-run request limit only                                                                                                                      |

## Phase 13 — UI revamp (AthenaHQ visual system)

| ID     | Task                                                                                                                | Status    | Evidence / notes                                                                                                                  |
| ------ | ------------------------------------------------------------------------------------------------------------------- | --------- | --------------------------------------------------------------------------------------------------------------------------------- |
| P13-01 | Design tokens: measured ramp, shadows, motion, dark theme override                                                  | COMPLETED | `apps/web/app/globals.css`; light values unchanged, `.dark` overrides surface/ink/line/glass only                                 |
| P13-02 | Dual fonts: Space Grotesk + Open Sans via `next/font`                                                               | COMPLETED | `app/layout.tsx`; both woff2 served from `/_next/static/media` (200 in the network panel)                                         |
| P13-03 | Light / dark theme toggle, system default, no flash                                                                 | COMPLETED | `components/theme/*`; verified in browser: class `dark`, `localStorage.promptrank-theme=dark`, ink `#f4f4f7`                      |
| P13-04 | Home page rebuilt on the reference order (18 sections)                                                              | COMPLETED | `components/marketing/*`; browser check at 1440 and 390, light and dark; 72px h1, no horizontal overflow                          |
| P13-05 | New marketing pages: pricing, platform, industries, enterprise, resources, about, contact, security, privacy, terms | COMPLETED | All return 200; marketing paths added to `lib/auth-paths.ts` so visitors can read them without a session                          |
| P13-06 | Auth pages restyled with the reference split layout                                                                 | COMPLETED | `app/(auth)/layout.tsx`; labels and `role="alert"` unchanged for the e2e suite                                                    |
| P13-07 | App shell: glass sidebar, grouped nav, theme toggle, dead link fixed                                                | COMPLETED | `components/layout/*`; `/notifications` now points at `/settings/notifications`. 2026-12-14: account footer made opaque after a live check at 1280×720 showed long business nav bleeding through the translucent footer |
| P13-08 | New app routes: platforms, competitors, sources, recommendations, observations                                      | COMPLETED | Built on existing endpoints; empty states used when a workspace has no data yet                                                   |
| P13-09 | Placeholder policy: names, logos, prices and case studies are reference examples                                    | COMPLETED | Marked in the UI and in `docs/design/DESIGN.md`; replace before launch                                                            |
| P13-10 | Side-by-side pixel parity with athenahq.ai                                                                          | BLOCKED   | The page's own HTML/CSS was not supplied, so the clone uses measured values. Remaining spacing deltas need the source files       |
| P13-11 | Landing copy grounded in the shipped product; Olostep named as the web layer                                        | COMPLETED | Replaced invented logos, case studies, prices and model counts. No em dashes remain in `apps/web` copy                            |
| P13-12 | Every API route has a page or action; Olostep jobs page added                                                       | COMPLETED | `/workspaces/:id/web-intelligence` links crawl, batch, answer, monitor and job list. Link audit: no internal href without a route. 2026-12-14: page rendered live with `OLOSTEP_API_KEY` set (start-job controls enabled, empty job list); no live Olostep job was started |
| P13-13 | Landing CTAs are Sign up and Login                                                                                  | COMPLETED | Hero and final CTA use `/sign-up` and `/sign-in`; the email capture form is removed                                               |
