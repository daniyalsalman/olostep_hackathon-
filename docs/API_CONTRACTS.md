# API contracts (`/api/v1`)

Envelope and codes: `packages/validation/src/api.ts`. Request schemas: `packages/validation/src/workspaces.ts`.

```json
{ "success": true, "data": {}, "meta": {} }
{ "success": false, "error": { "code": "RESOURCE_NOT_FOUND", "message": "...", "issues": [] } }
```

| Code               | HTTP                                                 |
| ------------------ | ---------------------------------------------------- |
| VALIDATION_FAILED  | 400 (includes `issues[]` with field paths)           |
| UNAUTHENTICATED    | 401                                                  |
| FORBIDDEN          | 403                                                  |
| RESOURCE_NOT_FOUND | 404 (also returned for workspaces you cannot access) |
| CONFLICT           | 409                                                  |
| RATE_LIMITED       | 429                                                  |
| INTERNAL_ERROR     | 500 (no internal details)                            |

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

Not yet implemented: `DELETE /me` (needs the Supabase admin API) and
`POST /workspaces/:id/invitations` (needs token issuing and email delivery). Both are tracked in
`TASK_REGISTRY.md`.
