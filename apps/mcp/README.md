# @inelcom/mcp

Remote read-only SAI knowledge MCP on Cloudflare Workers. The server uses
Better Auth OAuth through the portal. The production Worker uses OAuth only;
the previous Basic/API-key test gate and credentials have been retired.

## OAuth architecture

- Portal issuer: `https://sai.pauchiner.dev/api/auth`.
- Protected resource: `https://mcp.sai.pauchiner.dev/mcp`.
- OAuth authorization code + S256 PKCE, public-client DCR, and rotating refresh.
- `/mcp` accepts only Bearer access tokens with `mcp:read`. Basic and API keys
  are not accepted.
- Every request verifies signature, token type, issuer, audience, expiry, scope,
  active membership, permission, client, grant status and access generation.
- Permission revocation blocks unexpired tokens immediately. Restoration requires
  new authorization/consent, including for refresh tokens from an earlier generation.
- The portal signs tokens; the Worker uses its JWKS. No signing secret goes to MCP.
- CIMD is deliberately not advertised. The initial integration uses DCR; live
  ChatGPT and Claude interoperability remains a deployment acceptance check.

## Endpoints

| Path | Access |
| --- | --- |
| `/mcp` | OAuth Bearer + active permission and grant |
| `/.well-known/oauth-protected-resource/mcp` | Public resource metadata |
| `/.well-known/oauth-protected-resource` | Public metadata alias |
| `/healthz`, `/favicon.ico`, `/` | Public |

## Local development

Run the portal on a stable loopback URL (for example localhost:3001), and configure
`MCP_RESOURCE=http://localhost:8787/mcp` in its ignored `.dev.vars`. In the Worker's
ignored `.dev.vars`, use a restricted reader for the same Neon database, issuer
`http://localhost:3001/api/auth`, and resource `http://localhost:8787/mcp`.
Run `bun run --filter @inelcom/web dev --port 3001` and
`bun run --filter @inelcom/mcp dev`. Configure MCP Inspector with OAuth discovery,
not a static request header. A portal port change requires updating AUTH_ISSUER.
The dev command disables origin inference from production routes so Workers see
the real localhost origin and the canonical-resource check works locally.

The public metadata is safe to inspect with:

```sh
curl -i http://localhost:8787/.well-known/oauth-protected-resource/mcp
curl -i http://localhost:3001/.well-known/oauth-authorization-server/api/auth
curl -i -X POST http://localhost:8787/mcp
```

The last request must return 401 with a Bearer challenge, never knowledge content.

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

`search`, `fetch`, `list_knowledge`, and `resolve_term` expose knowledge.
`get_profile` is advertised only when the client explicitly requests `profile`
and `email` scopes. All tools advertise read-only annotations.

## Deploy after portal readiness

Publish the portal and its signing-key/discovery endpoints first. Configure the
custom domain, a restricted `MCP_DATABASE_URL` Worker secret, and the exact
AUTH_ISSUER/MCP_RESOURCE variables. Remove obsolete TEST_AUTH secrets
when switching the deployment. Build with `bun run --filter @inelcom/mcp build`
(dry-run); deploy with its `deploy` script only after portal readiness is confirmed.
Never deploy the OAuth-only Worker while the portal issuer is unavailable.

The metadata and endpoint URL must remain stable after users connect. The public
landing and health routes do not grant access to any knowledge. No per-entry ACL:
all invited users with active MCP permission read the same knowledge.

## Verification

Run root `bun run check`, `bun run lint`, and `bun run test`. The auth integration
suite exercises real Better Auth handlers and local PostgreSQL with captured email,
including consent tampering/denial, PKCE, resource binding, refresh, revocation,
restoration and new consent. Live connectors and Cloudflare runtime verification
are separate deployment checks. See `docs/oauth-implementation.md`.


### Production verification (2026-11-13)

Portal and MCP were deployed to their custom domains. Live checks confirmed portal
discovery/JWKS, protected portal redirects, MCP resource metadata and health, and
401 Bearer challenges for missing/invalid tokens and retired Basic/API-key input.
The MCP reader was verified to access authorization columns and deny session-token
access. The retired TEST_AUTH secrets were deleted. SMTP TLS/authentication passed
in Workers without sending a message. Real inbox delivery and ChatGPT/Claude
consent, refresh and reconnect remain manual acceptance checks.
