# Measurement methodology

Canonical summary of `plan.md` Part 3 and Module 13. Code vocabulary lives in
`packages/shared/src/enums.ts`; the two must change together.

## Core rules

1. Store the raw model answer before any classification; every metric traces back to observations.
2. A **mention** is not a **recommendation**. Shortlists are shown separately, never counted as recommendations.
3. Competitors are measured with exactly the same prompts, providers and settings as the target.
4. Never invent positions: a position exists only for explicitly ordered or numbered lists.
5. Citations explain sources, not causation. A citation never "caused" a recommendation.
6. API observations are measurements under documented conditions, not what every consumer sees.
7. Historical observations are immutable after finalization (corrections are audited reprocessing).

## Vocabulary

| Concept                                             | Values (`enums.ts`)                                                                                                                                                                      |
| --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Testing mode                                        | `model_only` (no search/grounding), `web_grounded` (provider search enabled). Stored separately, never merged.                                                                           |
| Recommendation status (one per entity per response) | `recommended`, `shortlisted`, `neutral_mention`, `negative_mention`, `ambiguous`, `not_mentioned`                                                                                        |
| Sentiment (separate field)                          | `positive`, `neutral`, `negative`, `mixed`, `unknown`                                                                                                                                    |
| Prompt cohort                                       | `branded`, `non_branded` (non-branded discovery is the primary visibility cohort)                                                                                                        |
| Prompt category                                     | discovery, recommendation, comparison, pricing, location_discovery, problem_solving, brand_research, alternatives, product_discovery, service_discovery, reputation_trust, informational |

## Per-observation record (spec 3.5)

Provider, model ID and snapshot, endpoint/variant, prompt text and version, testing mode,
search/grounding config, region, language, location, timestamp, request params, response ID,
raw answer, citations, token usage, estimated cost, latency, status, extraction version.
Comparisons across periods flag any change in provider configuration.

## Sampling

Default is 1 response per prompt × provider × mode, with 2–3 repetitions configurable for important
queries. Planned observations = prompts × providers × modes × repetitions
(`plannedObservationCount`), checked against budget before enqueueing. Repetitions are repeated
measurements of model output, never traffic or search volume.

## Metrics (Module 13)

Denominator = **valid** observations in the cohort: failed calls are excluded and partial responses
are tracked separately. Always show the sample size. Never merge providers/models, cohorts, modes or
geographies, or compare different prompt sets, without labelling it.

| Metric                 | Definition                                                                                                           |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Mention rate           | observations mentioning the business / valid observations                                                            |
| Recommendation rate    | `recommended` / valid observations (shortlist shown alongside)                                                       |
| Share of voice         | target mentions / all tracked-entity mentions over the same responses, each entity counted at most once per response |
| Top-three presence     | % of valid observations with position ≤ 3 in an explicit ordered list                                                |
| Average position       | mean of explicitly extracted positions, with the count shown                                                         |
| Sentiment distribution | among responses with a confirmed mention                                                                             |
| Citation coverage      | % of valid web-grounded responses citing the target domain (third-party coverage reported separately)                |
| Competitor overlap     | % of valid responses where target and competitor co-occur                                                            |
| Visibility trend       | consistent cohorts over time                                                                                         |
| Factual accuracy       | confirmed inaccuracies vs. unverifiable claims, kept distinct                                                        |

Composite score: deferred until the component metrics are validated. Proposed weights are
recommendation 40, mention 20, SoV 15, top-3 10, citations 10, sentiment 5. It must be versioned and
never replace the underlying metrics. It is not an MVP blocker.
