# promptRank design system

Status: implemented. Source of truth for every surface in `apps/web`.

Two parts: the **measured system** (below the fold) and the **product extension**
that the marketing reference does not cover. Tokens live in `app/globals.css`.

## 1. Principles

1. **Evidence over decoration.** Every number carries a sample size or a unit. No metric is
   shown without a way to see where it came from.
2. **One accent.** Indigo is reserved for primary actions, active navigation and key figures.
   It is never a page background or body text.
3. **Four ink levels, no more.** `ink`, `ink-strong`, `ink-variant`, `ink-muted`.
4. **Density is a feature.** Product surfaces use a tighter type rhythm than marketing.
5. **Optical consistency beats literal consistency.** 8px radius is the default; 10/16/20
   only for genuinely larger surfaces.

## 2. Colour

Measured values from the reference, plus documented additions.

| Token          | Value       | Use                                   |
| -------------- | ----------- | ------------------------------------- |
| `canvas`       | `#FBFBFB`   | Page background                       |
| `raised`       | `#EAEAEA`   | Sunken fills, meters, skeletons       |
| `glass`        | `#FFFFFF66` | Frosted surfaces (backdrop blur)      |
| `glass-strong` | `#FFFFFF99` | Frosted surfaces over media           |
| `outline`      | `#FFFFFF`   | Border on frosted surfaces only       |
| `line`         | `#E6E6E6`   | Standard border on opaque surfaces    |
| `line-strong`  | `#D4D4D4`   | Hover border, dashed empty states     |
| `ink`          | `#080808`   | Primary text                          |
| `ink-strong`   | `#000000`   | Emphasis                              |
| `ink-variant`  | `#464646`   | Secondary text                        |
| `ink-muted`    | `#5F5B56`   | Metadata, captions                    |
| `brand`        | `#4F39F6`   | Primary action                        |
| `brand-hover`  | `#1A47FF`   | Primary hover                         |
| `brand-wash`   | `#F1EEFE`   | Tinted backgrounds behind brand marks |

**Product extension** (not in the marketing reference, required for status and charts):

| Token                       | Value                 | Contrast on canvas | Use                         |
| --------------------------- | --------------------- | ------------------ | --------------------------- |
| `positive` / `positive-ink` | `#0096A3` / `#00636B` | 3.1:1 / 6.8:1      | Success fill / success text |
| `warning` / `warning-ink`   | `#D4AF37` / `#7D5F10` | 1.9:1 / 5.9:1      | Warning fill / warning text |
| `critical` / `critical-ink` | `#C4314B` / `#94213A` | 4.9:1 / 7.6:1      | Error fill / error text     |

Gold fails AA as text — use `warning-ink` for any label, `warning` only for bars and dots.

## 3. Typography

One family: **Space Grotesk**, self-hosted through `next/font`. Weights 300–700.

Marketing ramp: `text-display` 72, `text-h1` 65, `text-h2` 36, `text-h2-sm` 32,
`text-lead` 16, `text-prose` 14/1.86, `text-caption` 12.

Product ramp: `text-h3` 24, `text-title` 20, `text-lead` 16, `text-ui` 14/1.5,
`text-caption` 12, `text-micro` 10.

Rules:

- Headings are `font-bold` with negative tracking (`-0.02em` on h1–h3).
- Body copy is `font-normal`. Labels are `font-semibold`.
- Numbers use `.tabular`.
- Never use `text-prose` inside a table or row; it is a reading rhythm only.

## 4. Shape, elevation, motion

Radii: `rounded-sm` 8 (buttons, inputs, rows), `rounded-md` 10 (larger inputs),
`rounded-lg` 16 (cards, panels), `rounded-xl` 20 (hero surfaces), `rounded-full` (pills).

Shadows: `shadow-soft` for resting cards, `shadow-lift` for popovers, `shadow-brand` for
primary buttons, `shadow-glass` for frosted surfaces.

Motion: 150–300ms on interaction, 600ms on scroll reveal, `ease-brand`.
Everything respects `prefers-reduced-motion`. No animation library.

## 5. Primitives

Import from `@/components/ui/*`. Never re-implement these inside a feature.

| Component                                                                        | File                           | Notes                                                                                                       |
| -------------------------------------------------------------------------------- | ------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| `Button`                                                                         | `button.tsx`                   | `primary` (default), `secondary`, `glass`, `ghost`, `destructive`, `link`; sizes `sm`/`default`/`lg`/`icon` |
| `Input`, `Textarea`, `Select`                                                    | `input.tsx`                    | Native select; pass `<option>` children                                                                     |
| `Label`, `FormField`                                                             | `label.tsx`, `form-field.tsx`  | `FormField` wires `aria-describedby`                                                                        |
| `Alert`                                                                          | `alert.tsx`                    | tones `error`/`success`/`warning`/`info`; error keeps `role="alert"`                                        |
| `Card`, `CardHeader`, `CardTitle`, `CardContent`, `CardFooter`, `SectionHeading` | `card.tsx`                     |                                                                                                             |
| `Badge`, `StatusPill`                                                            | `badge.tsx`                    | tones `neutral`/`brand`/`positive`/`warning`/`critical`/`outline`/`dark`                                    |
| `TableShell`, `Table`, `THead`, `TBody`, `TR`, `TH`, `TD`                        | `table.tsx`                    | always wrap in `TableShell`                                                                                 |
| `Stat`                                                                           | `stat.tsx`                     | preformat `value`; `delta` is a number, `hint` explains the sample                                          |
| `Meter`, `Separator`                                                             | `meter.tsx`                    | inline rates                                                                                                |
| `Progress`                                                                       | `progress.tsx`                 | long-running jobs only                                                                                      |
| `Skeleton`, `Spinner`, `ErrorState`, `EmptyState`                                | `@/components/feedback/states` |                                                                                                             |
| `PageHeader`                                                                     | `page-header.tsx`              | title, description, actions, back                                                                           |
| `Tabs*`                                                                          | `tabs.tsx`                     | stateful tab sets only                                                                                      |
| `Dialog*`                                                                        | `dialog.tsx`                   | replaces `window.confirm`                                                                                   |
| `DropdownMenu*`                                                                  | `dropdown-menu.tsx`            |                                                                                                             |
| `Tooltip`, `InfoTip`                                                             | `tooltip.tsx`                  |                                                                                                             |
| `Switch`, `Checkbox`, `CheckboxField`                                            | `switch.tsx`, `checkbox.tsx`   |                                                                                                             |
| `Collapsible`, `Disclosure`                                                      | `collapsible.tsx`              | replaces `<details>`                                                                                        |
| `Wordmark`, `BrandMark`                                                          | `@/components/layout/brand`    |                                                                                                             |

## 6. Page composition

```text
<PageHeader title description actions back />
<section> … </section>          // gap-6 between sections
```

- Page title is `text-h3` (24px), never larger inside the app.
- Sections stack with `flex flex-col gap-6`.
- Cards own their own padding. Never nest a card inside a card.
- Empty states use `EmptyState` with a verb and a next action.
- Loading uses `Skeleton` shaped like the content it replaces, not a spinner.

## 7. Rules that must not break

- `Alert` with `tone="error"` keeps `role="alert"`; the auth e2e suite depends on it.
- Existing `aria-label` strings are part of the test contract. Keep them verbatim.
- Keep every user-visible string that a test asserts (`Sign in`, `Create account`,
  `Email`, `Password`, `No notifications yet.`).
- Do not add dependencies.
- Do not change `features/*/service.ts`, `features/*/hooks.ts`, or any file under `app/api`.
- Do not edit shared primitives, `globals.css`, or layouts; report instead.

## 8. Revamp (December 2026)

The marketing site now follows the athenahq.ai section order with promptRank naming.
Tokens stay in `apps/web/app/globals.css`; marketing surfaces add a `gradient-hero`
wash and a 96px section rhythm (`section-y`).

### Dark theme (product addition, not in the reference)

| Token             | Light     | Dark      | Use                   |
| ----------------- | --------- | --------- | --------------------- |
| `canvas`          | `#FBFBFB` | `#0B0B0F` | Page background       |
| `white` (surface) | `#FFFFFF` | `#14141A` | Cards, inputs, sheets |
| `raised`          | `#EAEAEA` | `#1C1C23` | Meters, skeletons     |
| `line`            | `#E6E6E6` | `#26262F` | Borders               |
| `line-strong`     | `#D4D4D4` | `#3B3B47` | Hover borders         |
| `ink`             | `#080808` | `#F4F4F7` | Primary text          |
| `ink-variant`     | `#464646` | `#B8B8C4` | Secondary text        |
| `ink-muted`       | `#5F5B56` | `#8F8F9C` | Metadata              |
| `brand`           | `#4F39F6` | `#8B7BFF` | Action, links on dark |
| `brand-wash`      | `#F1EEFE` | `#1D1936` | Tinted fills          |

Rules:

- The theme is a token override on `<html class="dark">`. Components never use `dark:` variants.
- The first visit follows `prefers-color-scheme`; a choice is stored in `localStorage` as
  `promptrank-theme`. An inline script applies it before paint, so there is no flash.
- Light mode remains the reference surface. Dark mode is an addition.

### Motion

Keyframes: `move`, `scale`, `industryFadeIn`, `industryLogosScroll(X)`,
`blinkAnimeBig/Med/Small`. Interaction stays 150–300ms. Marquees pause on hover and stop
under `prefers-reduced-motion`.

## 9. Placeholder policy

The revamp reuses the reference's customer names, advisory names, plan prices and result
statistics as **layout placeholders**. They are not promptRank facts. Each surface that shows
one labels it, and this file is the record. Replace them with your own data before launch.
