# ADR 0001: Monorepo, toolchain versions and build model

Date: 2026-12-12 · Status: Accepted

## Context

The spec mandates pnpm workspaces + Turborepo, strict TypeScript, Next.js App Router, a separate
Node worker, ESLint, Prettier, Vitest and Playwright. Versions must be current and compatible.

## Decision

- **Node 24 LTS**, **pnpm 10.34**, **Turborepo 2.11**.
- **TypeScript 6.0.3, not 7.x.** `typescript-eslint` 8.75 and `eslint-config-next` 16.5 declare
  `typescript <6.1.0`. Revisit when they support 7.
- **ESLint 9.39, not 10.x.** `eslint-plugin-react` and `eslint-plugin-import` (via
  `eslint-config-next`) do not support ESLint 10 yet.
- **Next.js 16.5, React 19.3, Tailwind 4.3** (CSS-first config, no `tailwind.config`).
  shadcn/ui is configured via `components.json`; components are added as screens need them.
- **Source-only internal packages.** No per-package compile step; Next transpiles them, the
  worker is bundled with **esbuild** (direct API, ~20 lines, instead of a wrapper like tsup).
- **ioredis 6** declared explicitly: BullMQ 6 lists it as an optional peer.
- pnpm `onlyBuiltDependencies` allows only `esbuild`'s install script.

## Consequences

Fast iteration, one build per app. Packages can't be consumed outside the monorepo without adding
a build step, which is acceptable for an application monorepo.
