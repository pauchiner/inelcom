# SAI portal authentication and MCP OAuth implementation plan

Status: agreed product decisions; isolated Better Auth spike implemented.
Date: 2026-11-13. Supersedes architecture recommendations in oauth-openai.md.

## Decisions

- Keep the existing showcase and tools public.
- Deploy the TanStack Start portal on Cloudflare at https://sai.pauchiner.dev.
- Use https://mcp.sai.pauchiner.dev/mcp as the canonical protected resource.
- Use Better Auth for email-code login, browser sessions, and MCP OAuth.
- Use Neon PostgreSQL and Drizzle. No company IdP integration is available.
- Allow only invited addresses at exactly inelcom.es or csdmail.inelcom.es.
  Do not implicitly allow other subdomains. Configure one explicit administrator
  email exception outside source control; verification is still required.
- Portal membership and MCP permission are distinct. Invitation acceptance grants
  both initially. All permitted users see the same knowledge.
- The administrator alone manages invitations and permissions through /admin.
- Disabling an account or removing MCP permission blocks the next MCP request,
  including requests with unexpired tokens. Authorization lookups fail closed
  when the database is unavailable; do not serve cached positive permissions.
- Revocation invalidates prior grants. Restoring permission does not revive them;
  users must reconnect and consent again.
- Include an email provider behind an application-owned sending interface.
- Target ChatGPT and Claude remote connectors first. Codex and other clients are
  subsequent compatibility checks. Directory publication is outside this pilot.

## Boundaries

Better Auth owns login sessions and protocol mechanics. Application code owns
invitations, allowed domains, administrator admission, membership, MCP permission,
and revocation policy. A valid signed OAuth token alone is insufficient.

The portal hosts the auth endpoints and login/consent pages. The MCP Worker hosts
protected-resource discovery pointing to the portal issuer. It validates token
signature, token type, issuer, audience, expiration, and mcp:read scope, then checks
current access and grant validity in Postgres before invoking knowledge tools.
Portal cookies should be host-only; do not share them with the MCP subdomain.

Shared code belongs in packages, with no imports from packages into apps.
`@inelcom/db` owns the client, schema, and migrations; `@inelcom/auth` depends on
it and owns Better Auth configuration, the auth adapter, and access rules.
Better Auth/Drizzle schema and adapter code remain server-only.

## Phase 1: isolated integration proof

Implemented in packages/auth with Better Auth and MCP plugin 1.7.22. It is not
mounted in either application. Local tests exercise real handlers with in-memory
storage and intercepted email, not Neon or real email delivery.

Verified locally: login, consent, public client DCR, S256 exchange, signed token
issuer/audience validation, refresh rotation/replay rejection, discovery.
The Neon HTTP/Drizzle factory includes a generated schema. The initial migration
and Better Auth persistence pass local PostgreSQL tests; live Neon connectivity
is verified with the initial migration applied. No users or admin were seeded.
See packages/db/README.md for commands and limits.

Open technical gates before choosing the final production configuration:

1. Better Auth CIMD requires a secure Workers metadata transport. The bundled
   Node transport cannot be copied into Workers. Validate a Workers-supported
   network boundary against Better Auth's full transport contract; plain fetch
   after a separate DNS check is insufficient. Do not advertise CIMD prematurely.
2. Test current ChatGPT and Claude registration behavior. DCR is opt-in, not a
   universal requirement. Select CIMD, DCR, or predefined clients based on actual
   interoperability. Public DCR needs registration limits and abuse controls.
3. Verify issuer-path discovery routing in TanStack Start and PRM aliases on the
   separate MCP hostname. Verify an unauthenticated MCP request points to PRM.
4. Prove token-kind enforcement as well as ordinary JWT verification; a portal
   session token or ID token must never be accepted as an MCP access token.

## Phase 2: persistence and invitation-only admission

Implemented: portal email-code login via configurable SMTP (Resend initially),
verified-email administrator bootstrap, exact-domain invitation admission, atomic
membership/permission acceptance, and shared database rate limits. Neon migrations
and SMTP TLS/authentication are verified. See apps/web/AUTH.md. Invitation
management, MCP grant lifecycle, and deployment remain in the following phases.

Generate the schema from the pinned Better Auth configuration. Review and commit
Drizzle migrations; apply them explicitly to a development Neon database first.
Add membership, invitations, permissions, and audit records around library-owned
schema. Invitations are expiring email-admission records; acceptance requires
verified mailbox ownership through OTP, not a bearer token. Resending/cancelling
updates the admission record. Prevent public account creation through every auth
entry path.

Bootstrap the sole administrator using a configured exact email, never a
first-user-wins rule or a client-editable role. Email delivery must support
Cloudflare Workers; select the provider before deploying. Bound send frequency,
OTP retries and expiry, and avoid disclosing invitation status to strangers.

Define a database-backed access generation per user/MCP resource. Bind each grant
to the generation at consent. On revocation, advance the generation and revoke
prior refresh tokens/consents. Every request compares the grant generation with
the current one. Refresh must preserve the original generation, never silently
upgrade an old grant. New consent is required after permission restoration.
Validate the exact Better Auth extension hooks needed before implementing this.

Invitation acceptance and permission/revocation updates need atomic semantics;
choose Neon transaction primitives or transactional SQL accordingly. The spike's
Neon HTTP adapter configuration alone does not establish these guarantees.

## Phase 3: portal and admin workflows

Implemented locally: /admin with authorized invitation create/resend/cancel,
member disabling, MCP permission revoke/restore, and recent audit activity.
Mutations use atomic PostgreSQL statements and captured-email integration tests.
No real invitations were sent during development. See apps/web/AUTH.md.

Add login and consent pages, authenticated auth routes, and /admin. Keep the
showcase public. Authorize every admin backend action independently of UI checks.
Support invite, pending/accepted status, resend, cancel, disable, remove MCP
permission, and restore permission. Show clear connector reconnection instructions.
Consent displays the actual client and scopes, not a hardcoded trusted client.

## Phase 4: connect the existing MCP Worker

Implemented in source: OAuth-only MCP gate, PRM, strict access-token verification,
per-request database authorization, profile tool, and tool security metadata.
The portal supports DCR, signed consent, PKCE and generation-bound refresh.
Local end-to-end tests cover revocation and restoration. Production deployment
and live-host interoperability are pending; do not switch the live MCP before
the portal issuer is publicly available.

Replace the test Basic/API-key gate with OAuth only when the complete path works.
Add per-tool OAuth metadata, protected-resource discovery, and current-access
checks. Test revoked users, revoked grants, wrong resources/scopes, expiry, refresh,
restoration, forged tokens, and database outages. Remove production test secrets
after migration. Preserve public health and favicon routes.

## Phase 5: deployment and interoperability

Deploy portal and MCP with explicit canonical URLs and HTTPS subdomains.
Configure Neon, auth signing secrets, administrator email, and email delivery
credentials through deployment secrets. Do not log tokens, codes, cookies, or
connection strings. The initial schema has been applied to the user-provided Neon database using
securely supplied credentials. Portal and MCP OAuth deployments are still pending.

Test with MCP Inspector, then real ChatGPT and Claude accounts: initial linking,
consent denial, token expiry, refresh, disconnect, revocation, permission
restoration, and reconnection. Record actual client IDs/callbacks from each host,
not assumptions. A passing local test suite does not satisfy this milestone.

## Sources

- Better Auth MCP: https://better-auth.com/docs/plugins/mcp
- Better Auth CIMD network boundary: https://better-auth.com/docs/plugins/cimd
- Better Auth Drizzle adapter: https://better-auth.com/docs/adapters/drizzle
- Better Auth email OTP: https://better-auth.com/docs/plugins/email-otp
- Better Auth TanStack integration: https://better-auth.com/docs/integrations/tanstack
