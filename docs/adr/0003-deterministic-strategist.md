# ADR 0003: Deterministic-first AI Visibility Strategist

- Status: Accepted
- Date: 2026-12-13

## Context

The Phase 11 strategist must save recommendations with traceable evidence and distinguish observations from inferences and suggested actions. The first implementation was designed against a checkout that had raw provider answers and citations but not Phase 8 classification tables or Phase 9 visibility aggregates. Those phases have since landed on `origin/main`; the initial strategist slice still does not consume their structured records. Free-form generation could make unsupported claims, especially when answer text and scraped/provider content are untrusted data.

## Decision

Build one worker orchestrator and deterministic analysis tools first. The initial analyzers may emit only recommendation candidates whose signal is directly checkable from existing business, prompt, competitor, observation, and citation records. Every candidate carries IDs for same-tenant successful observations. The worker validates those IDs and saves recommendation, evidence, and audit data atomically.

Recommendation wording and confidence/priority are derived from versioned rules. Provider-generated prose is not needed to produce or persist recommendations in this first slice. Add later analysis types only after their source records and classification/measurement definitions exist.

All generated recommendations start in `suggested`. Only authorized workspace users may change lifecycle status. The strategist never modifies a website, listing, review, or third-party source.

## Consequences

- Recommendations are reproducible and testable without live provider credentials.
- Evidence can be verified against the stored raw answer and citation rows.
- The first release covers a narrow set of discovery/citation gaps from literal matching; it must not imply comprehensive strategist coverage. The next strategist increment should consume structured classifications, normalized citations, and visibility metrics already present in the repository.
- Literal evidence matching has known recall/precision limits. Rules must use verified business aliases and normalized domains, and disclose uncertainty.
- Future LLM-authored summaries may be added behind the same evidence validator, with provider output schema validation and clear separation from observed facts.

## Alternatives considered

### Free-form LLM generates recommendations directly

Rejected for the first slice because deterministic evidence rules are easier to audit, citations do not prove causality, and model text could make claims not present in the evidence. It would add provider cost and credential dependence to the core workflow.

### Multi-agent framework with autonomous tools

Rejected because the plan explicitly says to begin with one controlled orchestrator and deterministic tools. A framework would add complexity before independent agent behavior is required.

### Wait until Phases 7–10 are complete

Not selected for the first vertical slice because raw observations already support narrow, useful discovery/citation signals. Phases 7–10 have since landed; integrating their monitoring, classification and metric outputs is now required before broader strategist claims. Phase 11 stays in review until that work and its quality gates are complete.
