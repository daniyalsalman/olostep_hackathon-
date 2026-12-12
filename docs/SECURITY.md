# Security model

Spec: `plan.md` Part 15, Module 02. Implementation: `packages/database/migrations/0002_security.sql`.

## Tenant isolation, in layers

1. **PostgreSQL RLS (authoritative).** Every workspace-owned table has RLS enabled. Policies call
   `app.has_workspace_role(workspace_id, min_role)`, which requires an _active_ membership in a
   _live_ (not soft-deleted) workspace.
2. **Server runs user requests as the user.** Route handlers verify the Supabase session with
   `auth.getClaims()` (JWT signature check) and run all queries through `withUserContext`, which
   sets `role authenticated` and the JWT claims for that transaction only. RLS applies to the
   server exactly as to a direct Supabase client.
3. **Application permissions.** `@avp/auth` (`can`, `assertCan`, `canManageMember`) gives precise
   errors and gates actions RLS cannot express. These checks add to RLS and never replace it.
4. **Enumeration resistance.** Foreign, unknown, deleted and malformed workspace ids all return
   `404 RESOURCE_NOT_FOUND`.

A workspace id supplied by the browser is never proof of access: membership is resolved in the
database for the verified user.

## Privileges

- `anon`: no table access.
- `authenticated`: explicit, column-scoped grants only. Examples: `users.display_name`,
  `workspaces.name/slug`, `workspace_members.role/status`. `workspace_invitations.token_hash` is not
  selectable. `updated_at` is set by trigger, not by clients.
- Writes that need several rows atomically (create workspace + owner membership + audit log) use
  `SECURITY DEFINER` functions in the private `app` schema, with `search_path = ''`.
- `jobs` and `audit_logs` are read-only for users and written only by privileged server/worker code.

## Ownership rules

Ownership is never granted by invitation or role change (DB check plus policy plus `canAssignRole`).
The owner membership cannot be removed or edited by anyone through member operations. An auth
identity that owns a workspace cannot be deleted (`ON DELETE RESTRICT`); deleting any other identity
cascades to its profile and memberships.

## Privileged connections

The table-owner connection (`createDatabase`) bypasses RLS. It is for the worker and trusted server
code only, and every such query must filter by a workspace id that was validated against its job
or record (spec Module 02).

## Secrets

Server-only keys never use the `NEXT_PUBLIC_` prefix (enforced by a config test). Logs redact keys,
tokens, passwords and auth headers (`@avp/observability`). `.env*` files are gitignored except
`.env.example`, and CI runs gitleaks.

## Verification

`packages/database/test/tenant-isolation.test.ts` and `apps/web/features/workspaces/service.test.ts`
run the real migrations on PGlite (in-process Postgres) with a Supabase auth stub. Still pending:
the same suite against a real Supabase project once credentials exist.
