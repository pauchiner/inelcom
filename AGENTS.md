# AGENTS.md

Inelcom portal: a set of IT tools/scripts for the SAI platform. Monorepo (Turborepo + Bun).

## Structure

- `apps/web` — TanStack Start app (Vite, React, Tailwind 4, shadcn/ui). Entry: `src/router.tsx`, routes in `src/routes/`.
- `apps/www` — reserved (empty) for a future marketing site.
- `packages/ui` — shared UI primitives (`Button`, `Card`, `CodeBlock`, `cn`). Exports TypeScript source directly.
- `packages/tsconfig` — shared base `tsconfig` (`@inelcom/tsconfig`).
- No `mcp` app yet (future).

Rules: apps may depend on packages; packages never on apps; no deep imports (`@inelcom/name/src/...`).

## Commands (run from repo root)

- `bun install`
- `bun run dev` — turbo dev (persistent)
- `bun run build` — turbo build
- `bun run check` — turbo typecheck (`^check` order: packages first)
- `bun run lint` — turbo lint
- `bun run format` — turbo format
- Single package: `bun run --filter @inelcom/web <script>` (or `@inelcom/ui`).

## Codegen / generated files

- `apps/web/src/routeTree.gen.ts` is generated — do not edit by hand. Regenerate with `bun run --filter @inelcom/web generate-routes`.
- Biome ignores it (`!**/routeTree.gen.ts`).
- Tailwind v4 scans `packages/ui/src` via `@source` in `apps/web/src/styles.css` — keep it when adding shared components.

## Conventions

- TypeScript `strict: true`. Banned: `any`, `@ts-ignore`, `@ts-expect-error` (without linked issue), `!`, `as` casts, `enum`, `namespace`, decorators, default exports (unless framework requires).
- Prefer `type` over `interface`, union literals over `enum`, early returns, plain functions/objects.
- Names: `camelCase` vars/functions, `PascalCase` types/components, `kebab-case` files. No abbreviations except `id`, `url`, `db`.
- No `console.log` in committed code. No dead code or unused exports.
- Validate external input at boundaries; throw `Error` objects, never strings.
- Shared UI imported as `@inelcom/ui` (not deep paths). App alias `@/*` -> `apps/web/src/*`.

## Testing

No test suite yet. When added, every bug fix needs a regression test; test behavior, not implementation.

## Definition of done

1. `bun run check`
2. `bun run lint`
3. No new `any`, casts, or suppressions
4. No unrelated changes in the diff