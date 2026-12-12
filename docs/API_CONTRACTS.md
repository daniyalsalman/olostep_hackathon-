# API contracts (`/api/v1`)

Envelope and codes: `packages/validation/src/api.ts`. Request schemas: `packages/validation/src/workspaces.ts`.

```json
{ "success": true, "data": {}, "meta": {} }
{ "success": false, "error": { "code": "RESOURCE_NOT_FOUND", "message": "...", "issues": [] } }
```

| Code                | HTTP                                                               |
| ------------------- | ------------------------------------------------------------------ |
| VALIDATION_FAILED   | 400 (includes `issues[]` with field paths)                         |
| UNAUTHENTICATED     | 401                                                                |
| FORBIDDEN           | 403                                                                |
| RESOURCE_NOT_FOUND  | 404 (also returned for workspaces you cannot access)               |
| CONFLICT            | 409                                                                |
| RATE_LIMITED        | 429                                                                |
| INTERNAL_ERROR      | 500 (no internal details)                                          |
| SERVICE_UNAVAILABLE | 503 (a required backend, such as the job queue, is not configured) |

All endpoints require a Supabase session cookie and return `cache-control: no-store`.

| Method | Path                                | Body                              | Permission                                | Returns                                                                                                                |
| ------ | ----------------------------------- | --------------------------------- | ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| GET    | `/me`                               | —                                 | signed in                                 | `{ id, email, displayName }`                                                                                           |
| PATCH  | `/me`                               | `{ displayName: string \| null }` | signed in                                 | profile                                                                                                                |
| GET    | `/workspaces`                       | —                                 | signed in                                 | `[{ id, name, slug, role, createdAt }]` (active memberships, live workspaces)                                          |
| POST   | `/workspaces`                       | `{ name, slug? }`                 | signed in                                 | 201 `{ id, name, slug, role: "owner" }`. A derived slug gets a suffix on collision; an explicit taken slug returns 409 |
| GET    | `/workspaces/:id`                   | —                                 | member                                    | `{ id, name, slug, createdAt, updatedAt, role }`                                                                       |
| PATCH  | `/workspaces/:id`                   | `{ name?, slug? }` (at least one) | `workspace:update` (admin+)               | `{ id, name, slug }`                                                                                                   |
| GET    | `/workspaces/:id/members`           | —                                 | `members:read`                            | `[{ id, userId, email, displayName, role, status, joinedAt }]`                                                         |
| DELETE | `/workspaces/:id/members/:memberId` | —                                 | admin+ for others; any non-owner for self | `{ id, removed: true }`. The owner can never be removed                                                                |

### Invitations

| Method | Path                                        | Body                             | Permission                | Returns                                                                |
| ------ | ------------------------------------------- | -------------------------------- | ------------------------- | ---------------------------------------------------------------------- |
| GET    | `/workspaces/:id/invitations`               | —                                | `members:manage`          | pending invitations                                                    |
| POST   | `/workspaces/:id/invitations`               | `{ email, role }` (role ≠ owner) | `members:manage`          | 201 `{ invitation, acceptUrl, emailDelivered }`; 409 if one is pending |
| DELETE | `/workspaces/:id/invitations/:invitationId` | —                                | `members:manage`          | `{ id, revoked: true }`                                                |
| POST   | `/invitations/accept`                       | `{ token }`                      | signed in, matching email | `{ workspaceId }`                                                      |

### Businesses

Businesses are nested under workspaces (deviation from the spec's flat `/businesses`), so every
request carries its tenant explicitly. Request schemas: `packages/validation/src/businesses.ts`.

| Method | Path                                              | Body                                                  | Permission                | Returns                                                                                     |
| ------ | ------------------------------------------------- | ----------------------------------------------------- | ------------------------- | ------------------------------------------------------------------------------------------- |
| GET    | `/workspaces/:id/businesses`                      | —                                                     | `businesses:read`         | summaries                                                                                   |
| POST   | `/workspaces/:id/businesses`                      | create schema                                         | `businesses:manage`       | 201 full profile                                                                            |
| GET    | `/workspaces/:id/businesses/:businessId`          | —                                                     | `businesses:read`         | profile with collections; each row has `source` and `confidence`                            |
| PATCH  | `/workspaces/:id/businesses/:businessId`          | partial; a collection replaces only user-sourced rows | `businesses:manage`       | profile                                                                                     |
| DELETE | `/workspaces/:id/businesses/:businessId`          | —                                                     | `businesses:manage`       | soft delete                                                                                 |
| GET    | `/workspaces/:id/businesses/:businessId/versions` | —                                                     | `businesses:read`         | immutable snapshots                                                                         |
| POST   | `/workspaces/:id/businesses/:businessId/research` | —                                                     | `research:run` (analyst+) | 202 `{ jobId, created }`; reuses an in-flight job; 400 without a website; 503 without Redis |
| GET    | `/workspaces/:id/businesses/:businessId/research` | —                                                     | `businesses:read`         | `{ jobs, urls, pages }` (page metadata only)                                                |

### Competitors

| Method | Path                                                          | Body                                                        | Permission                    | Response                                                               |
| ------ | ------------------------------------------------------------- | ----------------------------------------------------------- | ----------------------------- | ---------------------------------------------------------------------- |
| GET    | `/workspaces/:id/businesses/:businessId/competitors`          | —                                                           | `competitors:read`            | `{ competitors (with evidence), jobs }`                                |
| POST   | `/workspaces/:id/businesses/:businessId/competitors`          | `createCompetitorSchema`                                    | `competitors:manage` (admin+) | 201 competitor (`approved`, `source: user`); 409 duplicate name/domain |
| PATCH  | `/workspaces/:id/competitors/:competitorId`                   | `updateCompetitorSchema` (incl. `status` to approve/reject) | `competitors:manage`          | competitor                                                             |
| DELETE | `/workspaces/:id/competitors/:competitorId`                   | —                                                           | `competitors:manage`          | `{ deleted: true }`                                                    |
| POST   | `/workspaces/:id/businesses/:businessId/competitor-discovery` | —                                                           | `competitors:manage`          | 202 `{ jobId, created }`; queue `external-research`; 503 without Redis |

Spec 8.4 uses `/competitors/:id`; it is nested under the workspace here, like businesses.

### Prompts

| Method | Path                                                      | Body                    | Permission       | Response                                                    |
| ------ | --------------------------------------------------------- | ----------------------- | ---------------- | ----------------------------------------------------------- |
| GET    | `/workspaces/:id/businesses/:businessId/prompts?status=`  | —                       | `prompts:read`   | `{ prompts, jobs }`; status is optional                     |
| POST   | `/workspaces/:id/businesses/:businessId/prompts`          | `createPromptSchema`    | `prompts:manage` | 201 prompt; manual prompts are approved by default          |
| PATCH  | `/workspaces/:id/prompts/:promptId`                       | `updatePromptSchema`    | `prompts:manage` | updated prompt; text edits increment `promptVersion`        |
| DELETE | `/workspaces/:id/prompts/:promptId`                       | —                       | `prompts:manage` | `{ deleted: true }`                                         |
| POST   | `/workspaces/:id/businesses/:businessId/prompts/status`   | `{ promptIds, status }` | `prompts:manage` | `{ updated, promptIds }`; bulk approve/reject/pause/archive |
| POST   | `/workspaces/:id/businesses/:businessId/prompts/generate` | —                       | `prompts:manage` | 202 `{ jobId, created }`; generation runs in the worker     |

Template generation is the default. The worker can use a configured OpenAI, Anthropic or Gemini
provider for prompt drafts by setting `PROMPT_GENERATION_PROVIDER`; both that provider's key and
model must also be configured. Generated prompts remain drafts for user approval.

### LLM observations

| Method | Path                                                  | Body                                              | Permission       | Response                                                                    |
| ------ | ----------------------------------------------------- | ------------------------------------------------- | ---------------- | --------------------------------------------------------------------------- |
| POST   | `/workspaces/:id/businesses/:businessId/observations` | `{ promptIds, providers, modes, idempotencyKey }` | `prompts:manage` | 202 `{ jobId, created }`; prompts must be approved; queue `llm-monitoring`  |
| GET    | `/workspaces/:id/businesses/:businessId/observations` | —                                                 | `prompts:read`   | `{ observations, jobs }`; answers include citations, usage, mode and status |

`providers` accepts `openai`, `anthropic` and `gemini`; `modes` accepts `model_only` and
`web_grounded`. Requests are limited to 60 prompt/provider/mode combinations. Reuse the same
`idempotencyKey` when retrying one user action; a new key starts another observation batch. The
worker stores raw answer text and normalized citations/usage in workspace-scoped rows. Queue
payloads contain IDs only. `mode` records the requested mode; `searchUsed` and `groundingUsed`
record whether the provider response indicates its search tool ran.

### AI Visibility Strategist

| Method | Path                                                     | Body                 | Permission               | Response                                                       |
| ------ | -------------------------------------------------------- | -------------------- | ------------------------ | -------------------------------------------------------------- |
| GET    | `/workspaces/:id/businesses/:businessId/recommendations` | —                    | `recommendations:read`   | `{ recommendations: [{ ...recommendation, evidence }], jobs }` |
| POST   | `/workspaces/:id/businesses/:businessId/recommendations` | `{ idempotencyKey }` | `recommendations:manage` | 202 `{ jobId, created }`; queue `agent-analysis`               |
| PATCH  | `/workspaces/:id/recommendations/:recommendationId`      | `{ status }`         | `recommendations:manage` | `{ updated: true }`; invalid transitions return 409            |

The strategist currently emits only discovery-gap and grounded-citation-gap findings from
classified observations in completed monitoring runs. It requires at least two independent runs
and keeps prompt, provider and mode segments separate. Discovery findings use initial thresholds of
competitor recommendation rate ≥50% and target mention rate ≤25%; grounded citation findings use
competitor citation rate ≥50% and target citation rate ≤25%. These thresholds are heuristic and
have not been calibrated against a labeled evaluation set. Evidence links to the underlying
observations. Recommendation text distinguishes observed facts, inferences, suggested actions and
uncertainty. The worker does not make external changes.
The review lifecycle is `suggested → approved → in_progress → completed`, with dismissal allowed
from non-terminal states. Reuse the same UUID `idempotencyKey` when retrying a request.

### Reports

| Method | Path                                                           | Body                        | Permission         | Response                                                                  |
| ------ | -------------------------------------------------------------- | --------------------------- | ------------------ | ------------------------------------------------------------------------- |
| GET    | `/workspaces/:id/businesses/:businessId/reports`               | —                           | `reports:read`     | `[{ id, reportType, status, title, periodStart, periodEnd }]`             |
| POST   | `/workspaces/:id/businesses/:businessId/reports`               | `{ reportType, days? }`     | `reports:generate` | 202 `{ reportId, jobId }`; queue `reporting`                              |
| GET    | `/workspaces/:id/reports/:reportId`                            | —                           | `reports:read`     | `{ ...report, snapshot }`                                                 |
| GET    | `/workspaces/:id/reports/:reportId/export?format=csv`          | —                           | `reports:read`     | File download (`csv`, `json`, or server-rendered `pdf`); 409 until ready  |
| GET    | `/workspaces/:id/businesses/:businessId/reports/schedules`     | —                           | `reports:read`     | `[{ id, reportType, frequency, enabled, nextRunAt, lastRunAt }]`          |
| POST   | `/workspaces/:id/businesses/:businessId/reports/schedules`     | `{ reportType, frequency }` | `reports:generate` | 201 schedule; one per business and report type (re-posting updates it)    |
| PATCH  | `/workspaces/:id/businesses/:businessId/reports/schedules/:id` | `{ enabled }`               | `reports:generate` | Updated schedule; pausing clears `nextRunAt`, resuming restarts the clock |
| DELETE | `/workspaces/:id/businesses/:businessId/reports/schedules/:id` | —                           | `reports:generate` | `{ deleted: true }`                                                       |

Report types: `visibility_audit`, `weekly_summary`, `monthly_competitive`, `platform_comparison`,
`prompt_performance`, `citation_analysis`, `action_plan`. The period ends at request time and
defaults per type (7 or 30 days, max 365). The worker writes the snapshot once (`report-1`,
`metrics-1`); later monitoring never changes a generated report. Modes and cohorts are separate
segments. CSV is long-format (`mode, cohort, scope, subject, metric, value, count, sample`) with
spreadsheet-formula neutralisation. PDF is generated server-side from the frozen report snapshot;
the browser print view remains available.

Schedules take `frequency` `weekly` or `monthly`. The scheduler creates one report per due slot
covering the preceding 7 or 30 days, advances `nextRunAt` in the same transaction, and skips slots
missed while the worker was down instead of replaying them. A new schedule first runs one interval
after creation. Every generated report emits a `report_ready` notification; for that type email is
enabled by default and links to the report page (PDF download), and users can turn it off in
notification preferences. Scheduled reports are generated by the worker only: no client can create
reports on another member's behalf.

### Notifications and alerts

| Method | Path                                                    | Body                                        | Permission          | Response                                 |
| ------ | ------------------------------------------------------- | ------------------------------------------- | ------------------- | ---------------------------------------- |
| GET    | `/workspaces/:id/notifications`                         | —                                           | member (own only)   | `{ items, unread }`                      |
| POST   | `/workspaces/:id/notifications/read`                    | `{ ids? }`                                  | member (own only)   | `{ updated }`; omit `ids` to mark all    |
| GET    | `/workspaces/:id/notification-preferences`              | —                                           | member (own only)   | `[{ type, inApp, email }]` with defaults |
| PUT    | `/workspaces/:id/notification-preferences`              | `{ preferences: [{ type, inApp, email }] }` | member (own only)   | Updated preferences                      |
| GET    | `/workspaces/:id/businesses/:businessId/alert-settings` | —                                           | `monitoring:read`   | `{ enabled, minSample, changePoints }`   |
| PUT    | `/workspaces/:id/businesses/:businessId/alert-settings` | `{ enabled, minSample, changePoints }`      | `businesses:manage` | Updated settings                         |

Alerts are evaluated by the worker after every monitoring run: run outcome (completed / failed) and,
versus the previous run with the same configuration hash, per mode × cohort segment: mention and
recommendation declines, competitor mention increases (both runs need `minSample` valid responses
and an absolute change ≥ `changePoints`), and queries where the business went from always present
to always absent (≥2 responses each). Each recipient gets at most one notification per
`dedup_key`. Emails are sent via Resend when `RESEND_API_KEY` and `EMAIL_FROM` are configured on
the worker; otherwise they are marked `skipped`. Notifications are visible only to their recipient.

### Usage and budgets

| Method | Path                             | Body                                                      | Permission        | Response                                                             |
| ------ | -------------------------------- | --------------------------------------------------------- | ----------------- | -------------------------------------------------------------------- |
| GET    | `/workspaces/:id/usage`          | —                                                         | `usage:read`      | `{ periodStart, totals, byProvider, daily, limits, pricingVersion }` |
| GET    | `/workspaces/:id/usage/forecast` | —                                                         | `usage:read`      | `{ monthToDateUsd, projectedScheduledMonthlyUsd, businesses }`       |
| GET    | `/workspaces/:id/limits`         | —                                                         | `usage:read`      | `{ monthlyBudgetUsd, maxRequestsPerRun, alertThreshold }`            |
| PUT    | `/workspaces/:id/limits`         | `{ monthlyBudgetUsd, maxRequestsPerRun, alertThreshold }` | `settings:manage` | Updated limits (`null` = no limit)                                   |

Every stored successful LLM observation and every billable Olostep call creates one `usage_events`
row (idempotent by request reference). `estimated_cost_usd` comes from `@avp/shared` pricing.ts
(`pricing-2026-12`); `actual_cost_usd` is set only when the provider reports the charge (OpenRouter,
Olostep). Spend = actual when present, else estimate, per UTC calendar month. The worker checks
each monitoring run before its first request and fails it with `REQUEST_LIMIT_EXCEEDED` or
`BUDGET_EXCEEDED`; a `usage_limit_approached` alert is sent once per month at the threshold and at
100%. All costs are estimates, not invoices.

Not yet implemented: `DELETE /me` (needs the Supabase admin API). Tracked in `TASK_REGISTRY.md`.
