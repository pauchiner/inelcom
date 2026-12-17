# Authentication (`@inelcom/auth`)

The portal and MCP Worker share authentication and authorization code here.
The database client, schema and migration history remain in `@inelcom/db`.

- `@inelcom/auth/portal`: invited email-code login, OAuth provider and HTTP routing.
- `@inelcom/auth/access`: membership and invitation admission.
- `@inelcom/auth/database`: Better Auth's adapter over the shared database.
- `@inelcom/auth/admin`: invitation/member administration.
- `@inelcom/auth/oauth-access`: persisted grant generation and token claims.
- `@inelcom/auth/consent`: signed consent review and decisions.
- `@inelcom/auth/mcp`: strict access-token verification and per-request authorization.

OAuth uses public-client DCR, authorization code + S256 PKCE, signed consent and
rotating refresh tokens. CIMD is deliberately not advertised while its secure
Workers transport remains unimplemented. No client-credentials grant is enabled.

Every MCP request checks current membership, permission, client, grant and access
generation. Token refresh preserves the grant's original generation; admin
revocation followed by restoration cannot revive old tokens or grants.

Schema generation and the isolated protocol proof use an internal fixture that is
not exported by the package. Applications have only the portal factory as their
production-shaped authentication constructor.

Run `bun run --filter @inelcom/auth test`. Tests use local PostgreSQL, captured
email and real Better Auth handlers for registration, signed consent, login
continuation, PKCE, refresh, profile identity, revocation/restoration and failure
handling. The MCP app separately exercises tool metadata and account isolation.
These tests do not prove compatibility with live ChatGPT or Claude hosts.

See [portal setup](../../apps/web/AUTH.md), [database setup](../db/README.md), and
[the implementation plan](../../apps/mcp/docs/oauth-implementation.md).
