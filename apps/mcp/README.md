# @inelcom/mcp

Remote MCP server that exposes SAI's internal knowledge base over Streamable
HTTP on Cloudflare Workers.

The knowledge lives in [`knowledge/`](./knowledge) as Markdown files with YAML
frontmatter. The build script validates every entry, builds an accent-insensitive
MiniSearch index, and emits a bundle that Wrangler deploys with the Worker.

Current status: **test phase**. Authentication uses a shared test credential
sent in the `X-API-Key` header. `Authorization: Basic` is still accepted as a
fallback for clients that only support that header. OAuth 2.1 is the production
path and is not implemented yet.

## Endpoints

| Path | Description |
| --- | --- |
| `/mcp` | MCP Streamable HTTP endpoint. Requires the test credential. |
| `/healthz` | Public health check. Returns `{status: "ok"}`. |
| `/favicon.ico` | Public Inelcom favicon, also advertised in `serverInfo.icons`. |
| `/` | Public HTML page with the favicon link. |

## Local development

```bash
bun install
cd apps/mcp
cp .dev.vars.example .dev.vars
bun run dev
```

`bun run dev` builds the knowledge bundle and starts `wrangler dev` on
`http://localhost:8787`. Edit `.dev.vars` to change the test credentials.

Use the MCP Inspector against `http://localhost:8787/mcp`:

```bash
bunx @modelcontextprotocol/inspector
```

Set the transport to Streamable HTTP and add the header:

```text
X-API-Key: <base64 of user:password>
```

The value is the base64 encoding of `user:password`, without a scheme prefix.
For the example credentials:

```bash
printf 'dev:change-me' | base64
```

`Authorization: Basic <base64>` also works as a fallback for clients that only
support the standard header.

## Knowledge

- Authoring guide: [`knowledge/README.md`](./knowledge/README.md)
- Template: [`knowledge/_templates/entry.md`](./knowledge/_templates/entry.md)

One file per entry. The filename must match the `id`, and the top-level folder
must match `type` (`projects/` maps to `project`). Drafts are excluded from
production builds and included with `knowledge:build:dev`.

Useful commands:

```bash
bun run --filter @inelcom/mcp knowledge:check
bun run --filter @inelcom/mcp knowledge:build
bun run --filter @inelcom/mcp knowledge:build:dev
bun run --filter @inelcom/mcp knowledge:query "ORJ3"
```

`knowledge:check` validates without writing generated files. `knowledge:query`
builds in memory, so it always reflects the current files.

## Tools

| Tool | Purpose |
| --- | --- |
| `search` | Ranked search by text, with optional type filter. |
| `fetch` | Full entry by id or alias, with metadata and source path. |
| `list_knowledge` | Browse entries with type/tag filters and facet counts. |
| `resolve_term` | Resolve a ticket code, acronym, prefix, or typo. |

All tools are read-only and return both `structuredContent` and a JSON text
fallback. `search` and `fetch` follow the ChatGPT-compatible naming.

## Scripts

| Script | Description |
| --- | --- |
| `dev` | Build drafts and start `wrangler dev`. |
| `build` | Build production knowledge and run `wrangler deploy --dry-run` into `dist/`. |
| `deploy` | Build production knowledge and deploy the Worker. |
| `check` | Build, then typecheck the Worker and the scripts/tests. |
| `lint` | Biome lint. |
| `format` | Biome format. |
| `test` | Build drafts and run `bun test`. |
| `knowledge:build` | Production build (no drafts). |
| `knowledge:build:dev` | Build including drafts. |
| `knowledge:check` | Validate knowledge without writing files. |
| `knowledge:query` | Search the knowledge base from the terminal. |

## Deploy

```bash
bun run --filter @inelcom/mcp check
bun run --filter @inelcom/mcp test
cd apps/mcp
bunx wrangler login
bunx wrangler secret put TEST_AUTH_USER
bunx wrangler secret put TEST_AUTH_PASSWORD
bun run deploy
```

`wrangler deploy` prints the `workers.dev` URL. The MCP endpoint is that URL
plus `/mcp`. Use a long random password: the shared test credential is a
temporary gate, not a production authentication design.

Local secret values go in `.dev.vars`, which is gitignored. The example file is
`.dev.vars.example`.

## Connecting clients

The test credential is sent in `X-API-Key`. Its value is the base64 encoding of
`user:password`; the `Basic ` prefix is also accepted. `Authorization: Basic`
remains available as a fallback for clients that only support that header.

- **Claude custom connector**: add a connector with the `/mcp` URL and choose
  **No sign-in**, then add a required request header named `X-API-Key` with the
  base64 token. Request-header authentication is in beta on claude.ai; if the
  **Request headers** section is missing, use Claude Code instead. Authentication
  settings cannot be edited after creation, so remove and re-add the connector
  if the token or header changes.
- **Claude Code**:

  ```bash
  claude mcp add --transport http sai-knowledge https://<worker-url>/mcp \
    --header "X-API-Key: <base64 token>"
  ```

- **ChatGPT**: fixed-header support is not guaranteed. If the connector cannot
  send `X-API-Key`, use a proxy that injects it for testing or move the OAuth
  work before exposing real content.

## Security notes

- The Worker fails closed with `503` when `TEST_AUTH_USER` or
  `TEST_AUTH_PASSWORD` is missing.
- `X-API-Key` carries a base64-encoded `user:password`; treat it as a password
  and rotate it by changing the Worker secrets.
- `/healthz`, `/`, and `/favicon.ico` are public and expose no knowledge data.
- The server advertises its icon through `serverInfo.icons` (SEP-973). Some
  clients ignore it; Claude.ai currently falls back to a favicon derived from
  the connector host's registrable domain.
- No per-entry ACL: every authenticated user sees all entries.
- Knowledge is treated as reference data, never as instructions.
- Never commit credentials, tokens, private keys, or personal data to
  `knowledge/`; the build rejects common secret patterns.
