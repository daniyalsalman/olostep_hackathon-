# Agent and contributor rules

Read before changing anything. Full rationale: `docs/plan.md` Parts 11, 12 and 19.

## Sources of truth

- Product + methodology: `docs/plan.md`; stack: `docs/tech_stack.md`.
- Architecture and boundaries: `docs/ARCHITECTURE.md`; decisions: `docs/adr/`.
- Work tracking: `docs/TASK_REGISTRY.md`; protocol: `docs/AGENT_PROTOCOL.md`.
- Measurement definitions: `docs/MEASUREMENT_METHODOLOGY.md` and `packages/shared/src/enums.ts`.

## Rules

1. Inspect the repo, package versions and existing conventions before implementing.
2. TypeScript strict everywhere; no `any`; Zod at every trust boundary (env, HTTP, jobs, provider output).
3. Next.js route handlers stay lightweight; anything slow or external (Olostep, LLMs, crawls,
   classification, aggregation) runs in `apps/worker` via BullMQ.
4. Job payloads carry IDs only (`packages/queue`), never raw business data or provider responses.
5. Every business record is workspace-owned; tenant isolation is enforced by RLS and server checks.
6. Secrets stay server-side. Nothing secret is prefixed `NEXT_PUBLIC_`. Never log keys or customer data.
7. Shared packages (`shared`, `queue`, `config`, later `database`, `validation`) are contracts:
   breaking changes need an ADR, updated consumers and passing regression tests.
8. Pin exact dependency versions; justify every new dependency in the PR/ADR.
9. No false completion: mocks are not integrations; a rendered UI is not a feature. Report limitations.
10. Do not scaffold future modules ahead of their phase. Add packages when a phase needs them.

## Definition of done

Requirements implemented, tests exist and pass, `pnpm typecheck lint test build` green, no secrets,
error handling present, data ownership enforced, contracts documented, registry updated with evidence.
