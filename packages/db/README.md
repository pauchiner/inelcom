# Shared database (`@inelcom/db`)

The schema and initial migration are ready. The initial migration and the rate-limit-table migration were applied
to the user-provided Neon database on 2026-11-13. No users or administrator were
seeded. Use a dedicated development database/branch for further experiments.

## Package boundary

This server-only package owns the Neon/Drizzle client, all shared table schemas,
and the complete migration history. It has no dependency on the auth package.
`@inelcom/auth` depends on it and owns Better Auth configuration and its adapter.
Applications may import both packages through their public exports. Do not import
the database package from browser components or expose a database URL to Vite.

```ts
import {createDatabase} from '@inelcom/db';
import {invitation} from '@inelcom/db/schema';

// Obtain databaseUrl from the backend's deployment secrets.
const database = createDatabase(databaseUrl);
const invitations = await database.select().from(invitation);
```

Moving the already-applied migration here does not change SQL or the Neon schema.
Keep this package as the single owner of migrations for the shared database.

## Commands

From the repository root:

```sh
bun run --filter @inelcom/auth db:schema
bun run --filter @inelcom/db db:generate
bun run --filter @inelcom/db db:check
bun run --filter @inelcom/db test
bun run --filter @inelcom/auth test
```

`@inelcom/auth` owns `db:schema`, which regenerates
`packages/db/src/schema/better-auth.ts` from its pinned Better Auth configuration, without connecting to Postgres. Do not hand-edit that file;
regenerate it and run Biome formatting after changing auth plugins.
`src/schema/access.ts` contains the application-owned tables. After any schema
change, generate and review a new migration. Commit the SQL and `drizzle/meta`
snapshot/journal files together. Do not edit an applied migration.

The MCP Worker must not use the portal's broad database credential. Provision a
separate role with the column grants in [`docs/mcp-reader.sql`](./docs/mcp-reader.sql)
and set that connection string as `MCP_DATABASE_URL`. The Worker adapter is kept
schema-free so it cannot accidentally expose the portal's Drizzle tables.

For Neon, create a project/development branch and an empty database in your Neon
account. Use a region close to users and require TLS. Keep the connection strings
in secret storage, never source control. Supply a direct (unpooled) development
connection string for migrations; runtime connections may use Neon's pooled URL.
The migration command creates tables inside the selected database; it does not
create a Neon account/project/branch or a PostgreSQL database.

With DATABASE_URL supplied through your local environment or an ignored
`packages/db/.env.local` file:

```sh
bun run --filter @inelcom/db db:migrate
```

A private one-line connection-string file is also supported, without putting
credentials into command arguments:

```sh
cd packages/db
bun scripts/migrate.ts --stdin < /path/to/private-connection-string
```

Migrations use the PostgreSQL wire driver and Drizzle's transactional migrator,
not the Neon HTTP migrator, which applies individual statements separately.
The migration journal makes subsequent applications a no-op. Run one migration
job at a time; no application request should migrate the database.

## Tables and guarantees

Better Auth owns thirteen generated tables (including the shared rate limiter): users, sessions, accounts, verification
codes, signing keys, OAuth clients/resources and their links, consent, assertions,
and access/refresh tokens.

Five application tables add:

- `portal_membership`: one membership per auth user, active/disabled status,
  member/admin role, and a partial unique index limiting the pilot to one admin.
- `invitation`: normalized email, inviter, expiry, acceptance and cancellation.
  One pending invite per address; expired invitations must be cancelled before
  replacement. Admission is by verified mailbox ownership, not a bearer token.
- `mcp_permission`: explicit allowed flag (default false) and access generation.
- `mcp_grant`: user/client-bound grant with its original generation and revocation.
- `access_audit`: actor, subject, action and time; no tokens or email codes.

The application still must enforce exact company domains, the configured admin
email exception, email verification, expiry and single-use acceptance. Accept an
invitation and create membership/permission atomically. On disable/revoke, advance
the access generation, revoke refresh grants, and audit the change atomically.
Database tables alone do not enforce the OAuth lifecycle.

Neon HTTP supports individual statements and explicit batches, but the current
runtime adapter has interactive transactions disabled. Do not implement these
multi-step workflows as unrelated HTTP statements; use a transactional connection
or an atomic SQL operation when adding the workflows.

## Local verification

`packages/db/test/database.test.ts` applies the committed migrations to PGlite
(embedded PostgreSQL), verifies migration tracking, and tests constraints and
transaction rollback. The auth package separately tests Better Auth login and
resource persistence using the exported database schema and the same migrations. It does not require credentials or Docker.
This does not replace a migration and connection test against Neon.
