# ADR 0002: Olostep via documented REST API, not the `olostep` SDK

Date: 2026-12-12 · Status: Accepted

## Context

The spec prefers official SDKs, otherwise the documented REST API. The `olostep` npm SDK (1.2.3)
differs from the documented API: for example it takes `url` where the crawl API documents
`start_url`, and it puts content at the top level where the API nests it under `result`. It has
no searches or monitors support, and it depends on `node-fetch`.

## Decision

`@avp/olostep` is a small typed client over the documented REST API (`https://api.olostep.com/v1`)
using native `fetch`:

- Zod-validated responses (lenient objects; fields we use are checked).
- Retries with jittered exponential backoff for 429, 5xx, timeouts and documented retryable
  codes, honouring `Retry-After`. 4xx errors are not retried.
- Both documented error shapes are normalized into `OlostepError { status, code, retryable }`.
- Cursor pagination with loop detection.
- Every URL passes `assertPublicHttpUrl` (spec 15.2) before it is sent.
- An `onUsage` hook reports credits and cost per call (Module 18).
- Webhooks are not signed by Olostep (HMAC is "coming soon"). We authenticate them with a secret
  token in the registered webhook URL, compared in constant time, and dedupe on the event `id`.

## Consequences

Request and response shapes are owned and tested by us; Olostep API changes require updating
`src/types.ts`. Live behaviour is unverified until an `OLOSTEP_API_KEY` is available. All tests
use mocked HTTP. Revisit the SDK if it gains parity.
