# Phase 11 — AI Visibility Strategist implementation plan

## Goal

Build the first usable strategist as a controlled, auditable worker workflow. It analyzes persisted business data and classified monitoring observations, creates evidence-backed recommendations, and lets workspace analysts review and track them. Every saved recommendation must link to real records in the same workspace and business.

## Repository findings

- Phase 6 stores append-only provider answers and citations in `llm_observations`.
- Business profile, research pages, competitors, and approved prompts already have workspace-scoped tables and repositories.
- Worker work is queued through BullMQ with ID-only payloads and persistent `jobs` rows.
- Phases 7–10 provide monitoring/scheduling, deterministic entity and citation classification, visibility metrics, and a dashboard. The strategist now uses the shared metric engine and those stored classifications, scoped to successful observations in completed runs.
- Phase 11's product spec requires identifiable evidence, a distinction between observed fact/inference/action/uncertainty, human approval, and no autonomous external changes.
- `docs/AGENT_PROTOCOL.md`, referenced by `AGENTS.md`, is absent in this checkout; implementation follows the remaining repository rules and `docs/plan.md`.

## Scope for this first vertical slice

Implement the first strategist vertical slice over persisted evidence:

1. One worker orchestration service with deterministic tools for profile, research, approved competitors, prompts, successful LLM observations, and citations.
2. Discovery-gap candidates only when a current approved non-branded prompt has classified observations across at least two completed monitoring runs, an approved competitor has a recommendation rate of at least 50%, and the target mention rate is at most 25%. Candidates are segmented by prompt, provider and mode.
3. Citation-gap candidates only for grounded observations across at least two completed runs, when a tracked competitor citation rate is at least 50% and the target business citation rate is at most 25%. A citation alone will not be described as causing an answer.
4. Evidence-backed recommendations with priority, effort, confidence, explicit observation/inference/action/uncertainty fields, and human-controlled status.
5. An analyst-only generation endpoint, workspace-scoped read endpoint, analyst status updates, and a compact business-profile review surface.
6. Idempotent generation and safe retries. Worker queue payloads carry IDs only; recommendations and evidence are committed together with tenant checks.

The deterministic analysis uses the shared visibility metrics and current classifier output, and preserves links to the original observations. Its frequency thresholds are initial quality gates, not a validated precision evaluation. Do not claim content, reputation, factual-accuracy, source-change, or entity-consistency gaps until those signals have dedicated definitions and quality evaluation. Preserve raw answers and do not add a vector database or multi-agent framework.

## Architecture

```text
Analyst request
    -> thin API route + Zod validation + workspace permission check
    -> DB transaction creates agent-analysis job with only business/job IDs
    -> BullMQ agent-analysis queue
    -> strategist orchestrator loads tenant-scoped evidence tools
    -> deterministic gap analyzers produce candidates with source record IDs
    -> evidence validator rejects unsupported/foreign/empty evidence
    -> DB stores recommendation + evidence + audit metadata atomically
    -> API returns workspace-scoped recommendations for human review
```

The first slice uses deterministic recommendation generation rather than unconstrained LLM prose generation. This keeps claims reproducible and grounded. The input loader filters to successful observations from completed monitoring runs, approved current non-branded prompt versions and the active classifier version. The analyzer uses shared metrics and keeps prompt/provider/mode segments separate. The live database, Redis and provider integration remains unverified without credentials.

## Planned implementation order

1. **Contracts and ADR** — define statuses, categories, evidence types, request/response validation, scoring rules, idempotency, and explicit limitations. Record the deterministic-first decision in an ADR.
2. **Persistence** — add recommendation, evidence, and status-history tables; workspace RLS; composite tenant foreign keys; migration and database tests.
3. **Worker core** — add `agent-analysis` queue/job contract; tenant-scoped data loaders; candidate analyzers; deterministic priority/confidence scoring; evidence validation; atomic persistence; retry/idempotency tests.
4. **API** — add analyst-only generation and status transition operations plus member-readable recommendation/evidence listing; validate all inputs and map errors consistently.
5. **Review UI** — add a recommendations section on the business profile with evidence links/details, confidence, priority, uncertainty, and approve/start/complete/dismiss actions.
6. **Documentation and verification** — update API contracts, architecture, task registry, and phase status; run formatting, typecheck, lint, tests, and build; record that real Redis/Supabase/provider credentials remain unverified.
7. **Checkpoint commits** — commit the plan first; commit each implementation batch after its checks, then push only when the current changes are verified.

## Acceptance criteria

- A non-member cannot list, generate, or change recommendation status for another workspace's business.
- Viewers may read recommendations and evidence but cannot generate or change statuses.
- A recommendation cannot be persisted without at least one evidence record tied to a successful observation for the same business and workspace.
- No recommendation is generated from failed observations, unfinished monitoring runs, stale/unclassified observations, branded or outdated prompts, unapproved competitors, or ambiguous target matches.
- Duplicate generation requests are idempotent; retries do not duplicate recommendations or evidence.
- Suggested actions are reviewable; no external content or listing is changed automatically.
- Tests cover discovery/citation gap logic, evidence validation, retries/idempotency, authorization, and tenant isolation.
- Phase 11 remains in review until candidate precision is evaluated beyond deterministic threshold tests, broader recommendation categories pass quality evaluation, and live infrastructure verification is complete.

## Known limits and follow-up

- Recommendation thresholds are initial heuristics; they have not been calibrated against a labeled evaluation set.
- The current slice detects repeated discovery and citation patterns only; it does not compare historical trends or make content, reputation, factuality, or source-change findings.
- A provider answer and its citations are observations, not proof of causation or of consumer-facing behavior.
- Next, evaluate candidate precision on reviewed examples, then decide whether thresholds need calibration before expanding recommendation categories.
