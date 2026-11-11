# AGENTS.md

Inelcom portal: a set of IT tools/scripts for the SAI platform. Monorepo (Turborepo + Bun).

## Structure

- `apps/web` — TanStack Start app (Vite, React, Tailwind 4, shadcn/ui). Entry: `src/router.tsx`, routes in `src/routes/`.
- `apps/mcp` — Cloudflare Worker (`@inelcom/mcp`, `sai-knowledge-mcp`) exposing `knowledge/` as a remote MCP server. Knowledge is Spanish Markdown + YAML frontmatter; generated files go in `src/generated/`.
- `apps/www` — reserved (empty) for a future marketing site.
- `packages/ui` — shared UI primitives (`Button`, `Card`, `CodeBlock`, `cn`). Exports TypeScript source directly.
- `packages/tsconfig` — shared base `tsconfig` (`@inelcom/tsconfig`).

Rules: apps may depend on packages; packages never on apps; no deep imports (`@inelcom/name/src/...`).

## Commands (run from repo root)

- `bun install`
- `bun run dev` — turbo dev (persistent)
- `bun run build` — turbo build
- `bun run check` — turbo typecheck (`^check` order: packages first)
- `bun run lint` — turbo lint
- `bun run format` — turbo format
- `bun run test` — turbo test
- Single package: `bun run --filter @inelcom/web <script>` (or `@inelcom/ui`, `@inelcom/mcp`).

## Codegen / generated files

- `apps/web/src/routeTree.gen.ts` is generated — do not edit by hand. Regenerate with `bun run --filter @inelcom/web generate-routes`.
- `apps/mcp/src/generated/**` is generated from `apps/mcp/knowledge/**/*.md` — do not edit by hand. Regenerate with `bun run --filter @inelcom/mcp knowledge:build` (or `knowledge:build:dev` to include drafts).
- Biome ignores both (`!**/routeTree.gen.ts`, `!**/src/generated/**`).
- Tailwind v4 scans `packages/ui/src` via `@source` in `apps/web/src/styles.css` — keep it when adding shared components.

## Conventions

- TypeScript `strict: true`. Banned: `any`, `@ts-ignore`, `@ts-expect-error` (without linked issue), `!`, `as` casts, `enum`, `namespace`, decorators, default exports (unless framework requires).
- Prefer `type` over `interface`, union literals over `enum`, early returns, plain functions/objects.
- Names: `camelCase` vars/functions, `PascalCase` types/components, `kebab-case` files. No abbreviations except `id`, `url`, `db`.
- No `console.log` in committed code. No dead code or unused exports.
- Validate external input at boundaries; throw `Error` objects, never strings.
- Shared UI imported as `@inelcom/ui` (not deep paths). App alias `@/*` -> `apps/web/src/*`.

## Testing

`apps/mcp` uses `bun:test`; run it with `bun run test` or `bun run --filter @inelcom/mcp test`. Other apps have no test suite yet. When added, every bug fix needs a regression test; test behavior, not implementation.

## Definition of done

1. `bun run check`
2. `bun run lint`
3. No new `any`, casts, or suppressions
4. No unrelated changes in the diff