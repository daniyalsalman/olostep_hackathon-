# ADR 0005: Scheduled reports delivered by email

- Status: Accepted
- Date: 2026-12-13

## Context

Reports could be generated only on demand. Clients cannot be trusted to schedule work: they may be
closed, and a member's browser must never create reports on another member's behalf. The worker
already owns the recurring scheduler that starts monitoring runs, and notifications already carry
per-user preferences and Resend delivery. The `report_ready` notification type existed but had no
database enum value, producer or schedule.

## Decision

Recurring reports are a workspace-owned `report_schedules` row per business and report type, with a
`weekly` or `monthly` frequency and a `next_run_at` computed by `app.report_next_run`. Members read
schedules; analysts and above create, pause, resume and remove them through `/reports/schedules`.

The worker's existing scheduler tick creates one report (and one `reporting` job) per due slot. The
report row stores `schedule_id` and the slot string, and a partial unique index on
`(schedule_id, schedule_slot)` makes generation idempotent: a repeated or concurrent tick cannot
produce the same slot twice. The slot advance happens in the same transaction as the report insert,
so a crash either does both or neither. Slots missed while the worker was down are skipped rather
than replayed, matching monitoring.

Every generated report emits a `report_ready` notification, and that type defaults to email on:
a scheduled report exists to arrive by email, and users can opt out in notification preferences.
The email links to the report page so the PDF is one click away. Report delivery reuses the generic
alert email with a report-specific call to action.

## Consequences

- The enum value requires a migration (`ALTER TYPE ... ADD VALUE`), which Postgres forbids inside a
  transaction that also uses the new value; the value is not used in the same migration.
- No headless browser or attachment pipeline is needed: the email links to the existing server-side
  PDF endpoint, which already enforces membership and readiness.
- A newly created schedule first fires one interval later; analysts who need a report immediately
  generate one from the reports page.
- Email is only delivered when `RESEND_API_KEY` and `EMAIL_FROM` are configured; otherwise pending
  notifications are marked `skipped`, so the in-app notification still works.
- Live Supabase/Redis/Resend delivery remains unverified until project credentials are configured.
