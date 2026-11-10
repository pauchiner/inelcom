# AGENTS.md

This is the Inelcom portal, 
is a set of tools for the SAI platform that helps the team with scripts and tools to make the IT job faster.

It's written by me Pau, and you, I like simple solutions and clearance in the code, minimalistic stuff is my passion.


## Basic principles

- **Simplest solution wins.** Write the least code that solves the problem. If two solutions work, pick the one with fewer concepts.
- **No speculative work.** Don't add features, options, abstractions, or "future-proofing" that weren't asked for.
- **Change only what's needed.** Keep diffs small and focused. No drive-by refactors, renames, or formatting changes.
- **Ask when unclear.** If requirements are ambiguous, ask. Don't guess.

## Monorepo Structure

```text
apps/       # Deployable applications (never imported by other packages)
packages/   # Shared libraries (imported by apps or other packages)
tooling/    # Shared configs (tsconfig, eslint, etc.)
```

- Apps may depend on packages. Packages may **not** depend on apps.
- No circular dependencies between packages. Ever.
- Each package has one clear purpose. If you can't describe it in one sentence, split it or don't create it.
- Do **not** create a new package unless code is used by 2+ consumers. Until then, keep it local.
- Import across packages only via the package's public entry point (`@inelcom/name`). No deep imports (`@inelcom/name/src/...`).

## TypeScript Rules

- `strict: true` is mandatory. Never weaken it.
- **Banned:** `any`, `@ts-ignore`, `@ts-expect-error` (without a linked issue), non-null assertions (`!`), and `as` casts to bypass errors.
- Use `unknown` plus narrowing or schema validation (e.g. Zod) at boundaries.
- Prefer `type` over `interface` unless declaration merging is required.
- Prefer union literals over `enum`.
- Explicit return types on exported functions.
- No `namespace`, no decorators, no `default` exports (except where a framework requires it).
- Let inference work for locals. Don't annotate what TypeScript already knows.

## Simplicity Rules

- Prefer plain functions and plain objects over classes.
- Prefer composition over inheritance. Avoid inheritance entirely unless required.
- No abstraction until the **third** duplication (rule of three).
- No generics unless they remove real duplication and stay readable.
- No clever type gymnastics (deep conditional/mapped types). If a type needs a comment to explain it, simplify it.
- Max function length: ~40 lines. Max file length: ~300 lines. Max nesting: 3 levels.
- Prefer early returns over nested conditionals.
- Prefer explicit code over metaprogramming, magic, or dynamic behavior.
- No design patterns (factories, builders, DI containers, etc.) unless explicitly requested.

## Dependencies

- Tanstack suite, Biome, Shadcn, React, Tailwindcss, Zod, these are the kind of related libraries I like to work with.
- **Do not add a dependency without approval except from the list above.** Prefer the standard library and existing deps.
- Before proposing one, justify: what it replaces, its size, and its maintenance status.
- Use the workspace's existing tools. Don't introduce a second tool for the same job.
- Pin versions consistently using the workspace's package manager catalog or a single version per dep across the repo.

## Code Style

- Formatting and Linting is enforced by Biome. Don't hand-format or argue with it.
- Names: `camelCase` for variables/functions, `PascalCase` for types/components, `kebab-case` for files.
- Names must be descriptive. No abbreviations except well-known ones (`id`, `url`, `db`).
- Comments explain **why**, never **what**. Delete commented-out code.
- No `console.log` in committed code. Use the project logger.
- No dead code, unused exports, or unused dependencies.

## Error Handling

- Never swallow errors. No empty `catch` blocks.
- Throw `Error` objects (or subclasses), never strings.
- Validate all external input (HTTP, env, files, third-party APIs) at the boundary.
- Fail fast with clear messages. Don't add fallbacks that hide bugs.

## Testing

- Every bug fix includes a regression test.
- New logic includes tests. Test behavior, not implementation.
- Keep tests simple and flat: no logic, loops, or conditionals in tests.
- Don't mock what you can run for real. Mock only at system boundaries.
- Tests must be deterministic. No reliance on time, network, or random without control.

## Commands

Run from the repo root. Replace with your actual commands.

```bash
bun install          # install deps
bun build            # build all
bun check        # tsc across workspace
bun lint             # eslint
bun --filter <pkg> <script>   # target one package
```

## Definition of Done

Before finishing any task, all of these must pass:

1. `bun check`
2. `bun lint`
4. No new `any`, casts, or suppressions
5. No unrelated changes in the diff

## Agent Behavior

- **Read before writing.** Look at existing code and follow its conventions.
- **Plan briefly for non-trivial tasks** (a few bullet points), then implement.
- **Never** modify configs (`tsconfig`, `eslint`, CI, lockfiles) to make errors go away. Fix the code.
- **Never** delete or skip tests to make them pass.
- **Never** commit secrets or `.env` files.
- If a task needs a rule broken, stop and ask first.
- Report what you changed and why in 2–3 sentences. No lengthy summaries.
