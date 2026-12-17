# Portal login setup

`/login` sends a six-digit email code and verifies it before issuing a Better Auth
session. `/account` shows the verified email and role and supports signing out.
The showcase remains public. `/admin` manages invitations, members, and MCP
permissions. MCP OAuth consent and request enforcement use the shared authorization state.

## Server configuration

Copy `.dev.vars.example` to the ignored `.dev.vars` for local Cloudflare Vite development.
For deployment, use platform secrets. Never prefix these values with `VITE_`:

- `DATABASE_URL`: Neon runtime PostgreSQL connection string.
- `AUTH_BASE_URL`: `http://localhost:3000` locally, `https://sai.pauchiner.dev` for production.
  During Vite development, auth and invitation links follow the actual request
  port on the same configured loopback hostname (for example, fallback port 3001).
  Production always uses the configured URL; request origins are not inferred.
- `AUTH_SECRET`: a stable randomly generated secret of at least 32 characters.
- `ADMIN_EMAIL`: the exact sole administrator email. It may be outside company domains.
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURITY`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `SMTP_FROM`.
- `TRUSTED_PROXY_CIDRS`: comma-separated Cloudflare proxy CIDRs, required in
  production so rate limits cannot be bypassed with forged forwarding headers.
- `MCP_RESOURCE`: the exact protected-resource URL used by the MCP Worker.

Agreed configuration: administrator `calmgamessuport@gmail.com`, sender
`login@pauchiner.dev`, Resend SMTP on port 465 with TLS. Personal values are
configured in the ignored local environment rather than defaulted in code.
Resend uses an API key as its SMTP password, without invoking the HTTP API.

Apply committed database migrations first:

```sh
bun run --filter @inelcom/db db:migrate
bun run --filter @inelcom/web dev
```

Run the migration from an environment containing DATABASE_URL (or use the private
stdin-file method in packages/db/README.md). The second migration adds Better
Auth's database-backed rate limiter. It was applied to the existing development
Neon database in this implementation step.

## Admission and administrator bootstrap

Only invited email addresses at exactly `inelcom.es` or `csdmail.inelcom.es` can
start employee login. The configured administrator email is the sole exception.
There is no public registration and no first-user-wins administrator rule.

The administrator signs in normally with a verified email code. Only then is the
admin membership created. The database's single-admin constraint prevents a
second administrator. Changing ADMIN_EMAIL does not transfer an existing admin
role automatically; that needs a deliberate administrative migration.

An employee needs a pending, unexpired, uncancelled invitation record. Login proves
mailbox ownership via OTP; invitations are not bearer tokens. A single PostgreSQL statement atomically accepts the pending
invitation, creates membership and MCP permission, and records the acceptance.
Repeated login preserves existing permissions and never restores revoked access.
The admin dashboard owns creation, delivery, resend and cancellation of invitations.

Code lifetime is five minutes with three verification attempts. Codes are hashed
in Postgres. Code-send and OAuth limits are stored in Postgres and shared across
instances. The exact policy is in packages/auth/src/rate-limit.ts. The runtime
reads only Cloudflare's `cf-connecting-ip` after validating the configured proxy
chain.

Existing sessions are checked against current active membership for protected
portal reads. Session cookies remain host-only; no cross-subdomain cookie setting
is used. Account changes and extra auth endpoints are not mounted. Disabled
members cannot obtain new sessions or use the protected portal viewer.

## Verification and limits

Local PostgreSQL tests cover administrator bootstrap, allowed domains, invitation
expiry/cancellation, atomic provisioning, hashed codes, disabled sessions,
permission preservation, and rate limits across auth instances. The SMTP package
uses a fake local SMTP server to test actual protocol delivery without sending
mail externally. A production build checks server-only imports stay out of the
client bundle.

Resend SMTP TLS and authentication were verified on 2026-11-13. The SMTP
password is saved only in the ignored local environment. This checks the SMTP
connection, not delivery or sender-domain verification.
No external email is sent by the setup or verification scripts. The administrator
account is created only when the administrator completes an actual code login.
Live inbox delivery and ChatGPT/Claude connector integration still require an end-to-end check.


## Administrator dashboard

After the configured administrator completes email-code login, `/account` links
to `/admin`. Non-administrators are redirected to `/account`; unauthenticated
visitors are redirected to `/login`. Every server operation independently checks
the session and active administrator membership; hiding UI controls is not the
security boundary.

The dashboard lists the most recent 200 invitations, up to 200 members, and the
last 50 audit entries. Invitations show pending/accepted/cancelled/expired state.
Creating an invitation sends the existing `/login` URL through SMTP. Login still
requires mailbox verification; the invitation email is not a bearer credential.
Resend renews a pending/expired invitation for seven days. Cancelled invitations
can be replaced with a new invitation; accepted invitations cannot be resent.

SMTP delivery follows persistence. If SMTP fails, the invitation stays pending
and the UI reports that it was saved but not sent, with an explicit resend action.
A successful SMTP send is not proof of inbox delivery. Tests capture messages and
never send invitations to real addresses.

Destructive actions require an inline confirmation. Revoking MCP permission
advances its generation, revokes MCP grants and relevant OAuth access/refresh
tokens, removes relevant consent, and writes an audit entry in one PostgreSQL
statement. Restoring permission advances the generation without reviving grants,
tokens or consent. Disabling a member also expires portal sessions and preserves
the disabled membership so an invitation cannot bypass it. The pilot dashboard
does not re-enable disabled accounts. The administrator cannot modify their own
access or another administrator's role.

These operations update the shared authorization state checked by the OAuth Worker.

Admin service tests cover unauthorized callers, stale admin sessions, duplicate
invitations, SMTP retry, renewal/cancellation, accepted invitations, grant/token
revocation, consent removal, session invalidation, restoration, self-protection,
and rollback when any database update fails. No schema migration was needed for
this dashboard.

## MCP OAuth integration

The portal now serves Better Auth OAuth authorization, token, DCR, refresh,
revocation and JWKS endpoints. Discovery is at
`/.well-known/oauth-authorization-server/api/auth`; the issuer is the portal's
exact origin followed by `/api/auth`. `/consent` verifies the provider-signed
request before displaying client name, return origin, requested scopes and the
current account. The login page carries signed OAuth state through email login.
Only protocol endpoints are mounted; OAuth client-management endpoints and session
JWT issuance remain unavailable publicly.

The initial client-registration path is DCR. CIMD is not advertised: its required
secure metadata-fetch transport still needs a Workers-compatible implementation.
DCR and token endpoints use database-backed limits. Access tokens live for five
minutes. Only authorization-code and rotating refresh-token grants are enabled.
Tokens are resource-bound and carry the immutable grant generation. Session JWTs
and ID tokens cannot be substituted for access tokens.

`MCP_RESOURCE` must match the Worker exactly: `http://localhost:8787/mcp` for local
work, `https://mcp.sai.pauchiner.dev/mcp` for production. The Worker uses
`AUTH_ISSUER=http://localhost:3001/api/auth` for a portal on port 3001. Updating the
portal port requires updating that Worker setting; development origin inference
cannot change an external client's configured issuer.

The Worker enforces active membership, permission and grant generation on every MCP request.
Deploy the portal before switching the MCP Worker. Live ChatGPT and Claude
connection/refresh/reconnect tests require both HTTPS domains.


## Cloudflare deployment

The Vite Cloudflare adapter builds the portal for Workers. `wrangler.jsonc` declares
the custom domain and public configuration. Upload `DATABASE_URL`, `AUTH_SECRET`,
`ADMIN_EMAIL` and `SMTP_PASSWORD` with Wrangler secrets before publishing. Keep
`AUTH_SECRET` stable because it encrypts the persisted signing keys.

```sh
bun run --filter @inelcom/web deploy:check
bun run --filter @inelcom/web deploy
```

Deploy the MCP Worker after checking portal OAuth discovery and JWKS. The Worker
needs its own restricted `MCP_DATABASE_URL` secret and the matching issuer/resource settings.
SMTP uses the runtime socket API for hostname resolution, avoiding Nodemailer's
DNS resolver on Workers. TLS certificate verification remains enabled.
