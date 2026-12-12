# Phase 11 — AI Visibility Strategist implementation plan

## Goal

Build the first usable strategist as a controlled, auditable worker workflow. It will analyze persisted business data and raw LLM observations, create evidence-backed recommendations, and let workspace analysts review and track them. Every saved recommendation must link to real records in the same workspace and business.

## Repository findings

- Phase 6 stores append-only provider answers and citations in `llm_observations`.
- Business profile, research pages, competitors, and approved prompts already have workspace-scoped tables and repositories.
- Worker work is queued through BullMQ with ID-only payloads and persistent `jobs` rows.
- New commits on `origin/main` now provide Phases 7–10: monitoring/scheduling, deterministic entity and citation classification, visibility metrics, and a dashboard. The initial strategist was implemented against an earlier checkout and does not yet consume those structured contracts.
- Phase 11's product spec requires identifiable evidence, a distinction between observed fact/inference/action/uncertainty, human approval, and no autonomous external changes.
- `docs/AGENT_PROTOCOL.md`, referenced by `AGENTS.md`, is absent in this checkout; implementation follows the remaining repository rules and `docs/plan.md`.

## Scope for this first vertical slice

Implement the first strategist vertical slice over persisted evidence:

1. One worker orchestration service with deterministic tools for profile, research, approved competitors, prompts, successful LLM observations, and citations.
2. Discovery-gap candidates only when non-branded approved prompts have repeated successful observations, at least one approved competitor is explicitly named in the answer, and no verified target-business name or alias is present. This is a literal-match signal, not full entity classification.
3. Citation-gap candidates only when a grounded successful observation includes a tracked competitor domain and omits the target's verified domain. A citation alone will not be described as causing an answer.
4. Evidence-backed recommendations with priority, effort, confidence, explicit observation/inference/action/uncertainty fields, and human-controlled status.
5. An analyst-only generation endpoint, workspace-scoped read endpoint, analyst status updates, and a compact business-profile review surface.
6. Idempotent generation and safe retries. Worker queue payloads carry IDs only; recommendations and evidence are committed together with tenant checks.

This slice does not yet use the new classification, citation-source, or visibility-metric records to generate findings. Do not claim content, reputation, factual-accuracy, source-change, or entity-consistency gaps until the strategist consumes those signals and tests them against an evaluation set. Preserve raw answers and do not add a vector database or multi-agent framework.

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

The first slice uses deterministic recommendation generation rather than unconstrained LLM prose generation. This keeps claims reproducible and grounded. Phase 8 classifiers and Phase 9 metrics now exist in the repository, but wiring them into strategist evidence retrieval and analysis is follow-up work. The orchestration/tool boundary is designed to accept those deterministic signals.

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
- No recommendation is generated from failed/partial observations, branded prompts, unapproved competitors, or ambiguous name matches.
- Duplicate generation requests are idempotent; retries do not duplicate recommendations or evidence.
- Suggested actions are reviewable; no external content or listing is changed automatically.
- Tests cover discovery/citation gap logic, evidence validation, retries/idempotency, authorization, and tenant isolation.
- Phase 11 remains in review until the strategist uses monitoring, classification and metrics; broader recommendation categories pass quality evaluation; and live infrastructure verification is complete.

## Known limits and follow-up

- Literal matching can miss aliases and can produce false matches; only verified aliases and normalized domains will be eligible, and confidence will reflect the narrow signal.
- Evidence in the current analyzer is selected from recent successful observations; it does not compare visibility metric trends or explicitly scope candidates to completed monitoring runs.
- A provider answer and its citations are observations, not proof of causation or of consumer-facing behavior.
- Next, retrieve classified target/competitor entities, normalized citation sources and segmented visibility metrics, then add a distinct-run/frequency policy and evaluate candidate precision before expanding recommendation categories.
