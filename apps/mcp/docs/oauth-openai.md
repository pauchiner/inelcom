# OAuth 2.1 for `apps/mcp`: OpenAI/ChatGPT compatibility research

- **Date:** 2026-11-12
- **Status:** historical research; architecture superseded by [the implementation plan](oauth-implementation.md)
- **Scope:** `apps/mcp` (`sai-knowledge-mcp`), Cloudflare Worker, remote MCP over Streamable HTTP
- **Goal:** make the SAI Knowledge MCP server connectable from ChatGPT/Codex (and other modern MCP clients) with per-user OAuth 2.1, without weakening the current security posture.

> The interview decisions and Better Auth spike supersede the Cloudflare OAuth Provider and company SSO recommendations below. See [oauth-implementation.md](oauth-implementation.md) for the current plan. The original research is retained for reference.

## TL;DR

1. **ChatGPT cannot use the current `X-API-Key`/Basic credential.** The OpenAI host does not support custom API keys or static headers for MCP servers. Private MCP servers must implement OAuth 2.1.
2. **The MCP server must expose RFC 9728 protected-resource metadata and delegate to an authorization server that publishes RFC 8414 (or OIDC) metadata.** ChatGPT uses that discovery to find the authorization and token endpoints.
3. **Use `@cloudflare/workers-oauth-provider` 1.2.4** as the authorization server, running in the same Worker as the MCP resource server. It already implements the parts OpenAI cares about: OAuth 2.1 + PKCE S256, RFC 9728, RFC 8414, RFC 8707 resource binding, RFC 9207 `iss`, CIMD, DCR, refresh-token rotation, scoped tokens, and a consent-page API.
4. **Authentication of the human is the real design decision.** The library is not an identity provider. The fastest production path is **Cloudflare Access** scoped to `/authorize*` (Microsoft/Google/OTP SSO), then mint MCP tokens from the verified Access identity. The portable alternative is an **upstream OAuth login** (Microsoft Entra ID or Google Workspace) using the library's `beginUpstream`/`finishUpstream` helpers.
5. **A shared-password login reusing `TEST_AUTH_USER`/`TEST_AUTH_PASSWORD` is acceptable only for a POC.** It validates the ChatGPT OAuth flow but gives every user the same identity, so it is not suitable for production or a public plugin listing.
6. **Enable both CIMD and DCR.** ChatGPT prefers CIMD (`https://chatgpt.com/oauth/client.json`), but DCR is a useful fallback for other clients and for a known ChatGPT portal quirk that checks for `registration_endpoint` even when CIMD is advertised.
7. **Keep the knowledge read-only and expose a stable profile tool.** The current `search`/`fetch` tools already follow the ChatGPT convention. Add per-tool `securitySchemes` and, optionally, a `whoami` tool marked `_meta["openai/profile"]: true` for multi-account labeling.
8. **OAuth does not solve data governance.** It authenticates users and binds tokens to the MCP resource, but the knowledge content is still sent to OpenAI for processing. That requires an explicit decision about ChatGPT plan, data controls, retention, and which entries are allowed to leave the org.

## 1. What "OpenAI-compatible" means today

The current OpenAI documentation describes ChatGPT plugins/custom MCP servers (the UI also calls them connectors/apps). The authorization contract is the MCP authorization spec, currently revision **2026-07-28**. OpenAI's docs explicitly say:

> For an authenticated MCP server, you are expected to implement an OAuth 2.1 flow that conforms to the MCP authorization spec.

### 1.1 Non-negotiable requirements

| Requirement | Why OpenAI needs it | Current `apps/mcp` |
| --- | --- | --- |
| MCP Streamable HTTP at a stable HTTPS URL | ChatGPT and Codex connect over Streamable HTTP; the URL must be reachable from OpenAI | `/mcp` exists; URL is currently `workers.dev` |
| OAuth 2.1 authorization code flow with PKCE `S256` | ChatGPT is a public client and cannot keep a client secret | Missing |
| RFC 9728 Protected Resource Metadata (PRM) | ChatGPT discovers the authorization server from the MCP server | Missing |
| RFC 8414 Authorization Server Metadata (or OIDC discovery) | ChatGPT discovers authorize/token/registration endpoints and capabilities | Missing |
| RFC 8707 `resource` parameter echoed into the token audience | Binds the token to this MCP server; prevents token reuse elsewhere | Missing |
| Client registration via CIMD (preferred), DCR (fallback), or a predefined client | ChatGPT must obtain a `client_id` without a human copying secrets | Missing |
| `authorization_response_iss_parameter_supported: true` and `iss` in responses | Lets ChatGPT use the stable redirect URI and protects against mix-up attacks | Missing |
| `code_challenge_methods_supported` includes `S256` | MCP requires PKCE; ChatGPT refuses servers that do not advertise it | Missing |
| `token_endpoint_auth_methods_supported` includes `none` and/or `private_key_jwt` | ChatGPT's CIMD document offers both; the AS must agree on one | Missing |
| Refresh tokens, ideally with `offline_access` advertised | ChatGPT may lose access when the access token expires | Missing |
| `401` with `WWW-Authenticate: Bearer resource_metadata="..."` | Triggers OAuth linking and re-authorization | Current challenge is `Basic` |
| Per-tool `securitySchemes` metadata | Tells ChatGPT which tools require OAuth | Missing |
| Optional `_meta["mcp/www_authenticate"]` on tool errors | Triggers the tool-level linking UI, especially for mixed auth | Missing (not needed if the whole endpoint is OAuth-gated) |
| Optional `_meta["openai/profile"]: true` profile tool | Lets OpenAI recognize the same account across reconnections and support multiple accounts | Missing |
| mTLS and/or IP allowlist | Optional client-identification hardening; not a replacement for OAuth | Not configured |

### 1.2 What ChatGPT does not support

- **Custom API keys or arbitrary static headers.** This is the main blocker for the current `X-API-Key` design.
- **Machine-to-machine OAuth grants** such as `client_credentials`, service accounts, or JWT bearer assertions.
- **Customer-provided mTLS certificates.** ChatGPT can present an OpenAI-managed client certificate, but that is a transport-level identity check, not user authorization.
- **A server that only implements DCR when the client expects CIMD** (or vice versa). Supporting both is the safest interoperability choice.

### 1.3 Internal connector vs public plugin

There are two different finish lines:

- **Internal custom MCP server / plugin**: a workspace admin or user adds the server URL and completes OAuth. The server can stay private to the org. This is the likely target for SAI's internal knowledge base.
- **Public plugin directory submission**: requires a public HTTPS endpoint, domain verification, privacy policy, terms, support process, per-user OAuth, rate limits, logging, and OpenAI review. The knowledge base is internal, so public listing is probably out of scope, but the technical bar is the same plus review/legal work.

## 2. Current state and gap analysis

`apps/mcp` is a Cloudflare Worker that exposes:

| Path | Current behavior |
| --- | --- |
| `/mcp` | MCP Streamable HTTP, protected by a shared `X-API-Key` or `Authorization: Basic` credential |
| `/healthz` | Public health check |
| `/favicon.ico` | Public icon |
| `/` | Public HTML landing page |

The auth gate is `src/auth/test-auth.ts`:

- Fails closed with `503` if `TEST_AUTH_USER` or `TEST_AUTH_PASSWORD` is missing.
- Accepts `X-API-Key: <base64(user:password)>` and `Authorization: Basic <base64(user:password)>`.
- Uses constant-time comparison for the shared credential.
- Returns a `401` with `WWW-Authenticate: Basic`.

The MCP server itself is in good shape for ChatGPT:

- `search`, `fetch`, `list_knowledge`, and `resolve_term` are read-only.
- `search` and `fetch` follow the naming convention ChatGPT expects for knowledge retrieval.
- Tools return both `structuredContent` and a JSON text fallback.
- Tools have `outputSchema` and read-only annotations.
- `serverInfo.icons`, `description`, and `instructions` are set.
- The handler is stateless (`createMcpHandler` from `agents/mcp/server`), so there is no `Mcp-Session-Id` to harden.

What is missing is entirely on the authorization side:

1. No OAuth discovery endpoints.
2. No authorization server, token endpoint, or client registration.
3. No per-user identity; everyone shares one credential.
4. No token audience, expiry, scopes, or refresh.
5. No consent page.
6. No revocation or offboarding story.
7. README explicitly says OAuth 2.1 is the production path and is not implemented.

## 3. Options considered

| Option | How it works | Pros | Cons | Verdict |
| --- | --- | --- | --- | --- |
| **Cloudflare Workers OAuth Provider** | Run `OAuthProvider` in the existing Worker; it acts as AS + resource server; KV stores clients/codes/tokens | Spec-complete, CIMD + DCR, RFC 9207, resource binding, refresh rotation, no vendor, fits the current stack, free tier is enough | You own the login/consent page; KV is eventually consistent; new dependency | **Recommended** |
| **External IdP as AS** (Auth0, WorkOS, Stytch, Keycloak) | Worker only hosts PRM and validates JWTs from the IdP | Established IdP, SSO, compliance, admin UI | Vendor cost/config; IdP must support CIMD/DCR and echo `resource`; Worker still needs PRM and token verification | Good if the org already has one |
| **Microsoft Entra ID as AS** | Manual app registration; ChatGPT uses client ID/secret and the connection-specific callback | Microsoft SSO, existing directory | No CIMD/DCR; ChatGPT needs a confidential client per connection; `resource`/Application ID URI quirks; least seamless | Possible, not recommended as first path |
| **Cloudflare Access as AS** | Access OIDC app issues tokens | SSO, MFA | Access is not an MCP AS; no CIMD/DCR; designed for apps, not dynamic MCP clients | No; use Access only as the **login gate** |
| **Roll your own OAuth** | Implement authorize/token/registration/PKCE yourself | Full control | High risk; easy to get subtle security wrong; lots of spec surface | No |
| **Keep API key / no auth** | Current behavior | Zero work | ChatGPT cannot connect; no per-user identity; no revocation | Only for local/Claude header use |

The recommended option is the Cloudflare provider because it is the smallest change that satisfies the OpenAI contract without adding a vendor. If Inelcom already has Auth0/WorkOS/Stytch, that can replace the provider later; the MCP server's PRM and token verification would remain.

## 4. Recommended architecture

### 4.1 One Worker, two OAuth roles

Use `@cloudflare/workers-oauth-provider`'s combined `OAuthProvider` initially:

```text
ChatGPT/Codex
    │  OAuth authorization-code + PKCE
    ▼
SAI Worker
    ├── /authorize       user login + consent (application code)
    ├── /oauth/token     provider-managed
    ├── /oauth/register  provider-managed DCR fallback
    ├── /.well-known/... provider-managed PRM/AS metadata
    └── /mcp             provider validates Bearer token
                              │
                              ▼
                         SAI knowledge tools
```

The provider stores OAuth state, registered clients, authorization codes, grants,
access tokens, and refresh tokens in a KV namespace. It binds issued tokens to
the canonical MCP resource, rotates refresh tokens, and exposes verified auth
context to the handler.

For a future multi-service design, split the authorization server into a separate
Worker and use an `OAuthResourceServer` in this Worker. That is not necessary for
the first deployment.

### 4.2 Canonical resource URL

Production should use one exact value everywhere:

```text
https://mcp.inelcom.com/mcp
```

The same string must be used as:

- the OAuth provider's `resourceMetadata.resource`;
- the `resource` parameter in authorization and token requests;
- the token audience (`aud`);
- the URL ChatGPT enters as the MCP server URL.

Do not use a `workers.dev` URL in production if a custom domain is available.
Avoid changing the path or adding/removing a trailing slash after users connect.

Local development can use `http://localhost:8787/mcp`; the provider permits HTTP
only for loopback resources.

### 4.3 Human authentication choices

The Cloudflare provider issues MCP tokens but does not authenticate users itself.
The `/authorize` page must establish a stable `userId` and ask for consent.

**Recommended for SAI:** use the existing company identity provider (likely
Microsoft Entra ID) as an upstream login. The flow is:

1. Parse and validate the MCP authorization request.
2. Show the client name, requested scopes, redirect hostname, and the fact that
   access is going to ChatGPT.
3. After approval, redirect to Entra using `beginUpstream()`.
4. In the callback, validate state and exchange the Entra code.
5. Call `completeAuthorization()` with the immutable Entra subject (`sub`), not
   the email address, and store any needed refresh token in encrypted `props`.

Cloudflare Access can protect `/authorize` as an alternative login gate, but it
should not be treated as the MCP authorization server. If Access is used, map its
verified identity to a stable internal user ID before completing authorization.

The consent page must not be skipped merely because the user has previously
logged into Entra. OAuth consent is per client, redirect URI, resource, and scope;
this prevents a confused-deputy attack.

## 5. Proposed implementation plan

### Phase 0 — decide policy (before coding)

- Confirm whether ChatGPT access is for an internal Business/Enterprise/Edu
  workspace only.
- Choose the production custom domain and immutable resource URL.
- Confirm the authoritative identity provider and user identifier claim.
- Define whether every knowledge entry may be sent to ChatGPT.
- Define baseline scope: `mcp:read` is sufficient for the current read-only tools.
- Decide whether `/healthz`, `/`, and `/favicon.ico` remain public (recommended).

### Phase 1 — replace the test gate with OAuth

1. Add `@cloudflare/workers-oauth-provider` to `apps/mcp`.
2. Add an `OAUTH_KV` KV namespace binding.
3. Add `MCP_RESOURCE` as a deployment variable/secret, with the production URL.
4. Add `compatibility_flags: ["global_fetch_strictly_public"]` for safe CIMD
   resolution. Keep the current compatibility date or use a current one.
5. Configure `OAuthProvider` with:

   ```ts
   {
     authorizeEndpoint: '/authorize',
     tokenEndpoint: '/oauth/token',
     clientRegistrationEndpoint: '/oauth/register',
     apiRoute: '/mcp',
     scopesSupported: ['mcp:read', 'offline_access'],
     requiredScopes: ['mcp:read'],
     clientIdMetadataDocumentEnabled: true,
     resourceMetadata: {
       resource: env.MCP_RESOURCE,
       authorization_servers: [env.MCP_ISSUER]
     }
   }
   ```

   If the combined provider is the issuer, `MCP_ISSUER` is the same origin as
   the Worker. If a separate IdP is used, it must be the exact issuer URL.

6. Remove the production dependency on `test-auth.ts`; retain it only for a
   temporary local compatibility mode if needed.
7. Implement `/authorize` GET/POST and the upstream identity callback using the
   provider's consent helpers.
8. Ensure error redirects include `iss` and that the provider metadata advertises
   `authorization_response_iss_parameter_supported: true`.

### Phase 2 — annotate tools and identity

Add OAuth metadata to every protected tool, for example:

```ts
_meta: {
  securitySchemes: [{type: 'oauth2', scopes: ['mcp:read']}]
}
```

Add a `whoami`/`get_profile` read-only tool with an empty input object. It should:

- resolve identity only from verified auth context;
- return a persisted opaque profile ID, stable across refresh/reconnect;
- optionally return display `name`, `email`, and `nickname`;
- return `structuredContent` plus identical JSON text;
- declare `outputSchema`;
- include `_meta: {'openai/profile': true}`.

Do not expose tokens, internal claims, or editable email as the profile ID.

### Phase 3 — hardening and operations

- Use a custom domain and HTTPS-only production route.
- Validate issuer, audience/resource, expiry, signature/introspection result, and
  scopes on every request. Never trust a decoded JWT without verification.
- Keep `mcp:read` as the only scope until write tools exist.
- Rate-limit `/authorize`, `/oauth/register`, and failed token requests.
- Log request IDs, OAuth error categories, user ID, client ID, and tool name—but
  never access/refresh tokens, authorization codes, cookies, or client secrets.
- Add revocation/offboarding: revoke all grants for a user when their SAI access
  is removed.
- Configure short access-token lifetimes and refresh-token rotation. Preserve
  `offline_access` only in AS metadata; do not list it as a resource requirement.
- Consider Cloudflare WAF/rate limiting and OpenAI IP allowlisting as defense in
  depth. IP allowlisting is not authentication.

## 6. Expected OAuth sequence

1. ChatGPT sends an MCP request without a token to `/mcp`.
2. The resource server returns `401` with a Bearer challenge pointing to
   `/.well-known/oauth-protected-resource/mcp` and `scope="mcp:read"`.
3. ChatGPT fetches PRM and discovers the authorization-server issuer.
4. ChatGPT fetches AS metadata and verifies PKCE `S256`, issuer, token endpoint,
   `resource` support, and client registration capabilities.
5. ChatGPT uses the stable CIMD client ID when available; otherwise it calls DCR.
6. ChatGPT opens `/authorize` with `resource`, `scope`, `state`, and PKCE values.
7. The user signs in and approves the displayed client/scopes.
8. The server redirects to the exact ChatGPT callback configured in the ChatGPT
   management page. With RFC 9207 support this is normally:

   ```text
   https://chatgpt.com/connector_platform_oauth_redirect
   ```

   Otherwise use the callback-ID-specific URL shown by ChatGPT.

9. ChatGPT validates `iss`, exchanges the code with `resource` and verifier, and
   receives an access token and refresh token.
10. ChatGPT sends `Authorization: Bearer <token>` on every MCP request.
11. The Worker validates the token and executes only authorized tools.

## 7. Testing checklist

### Automated tests

Add regression tests for:

- PRM and AS discovery JSON and cache headers;
- missing, malformed, expired, wrong-issuer, wrong-audience, and insufficient-
  scope bearer tokens;
- exact resource/audience binding;
- PKCE S256 authorization-code exchange;
- redirect URI and `iss` validation;
- DCR metadata validation and rate limiting;
- consent denial and forged/stale consent handles;
- refresh-token rotation and revoked refresh tokens;
- profile ID stability and account separation;
- every knowledge tool requiring `mcp:read`.

### Manual interoperability tests

Use MCP Inspector's Auth settings first, then test:

1. ChatGPT custom MCP server with OAuth.
2. ChatGPT reconnect after access-token expiry.
3. ChatGPT reconnect after refresh-token rotation.
4. A second ChatGPT account/workspace.
5. Claude connector and Claude Code.
6. Cursor or another MCP client using DCR.
7. A denied consent and a user removed from the SAI directory.

Useful discovery checks:

```bash
curl -i -X POST https://mcp.inelcom.com/mcp
curl -i https://mcp.inelcom.com/.well-known/oauth-protected-resource/mcp
curl -i https://mcp.inelcom.com/.well-known/oauth-authorization-server
```

The first command should be a `401`, not the current Basic challenge. The two
metadata responses must be valid JSON and must contain the exact production
resource, issuer, token endpoint, PKCE S256, and registration capabilities.

## 8. Risks and mitigations

| Risk | Mitigation |
| --- | --- |
| Internal knowledge leaves the SAI boundary | Classify entries; expose only approved visibility; confirm ChatGPT workspace data controls; consider a filtered repository/tenant |
| Prompt injection in Markdown | Keep the existing rule that knowledge is reference data, not instructions; do not let content alter authorization or tool policy |
| OAuth confused deputy | Consent before upstream login; provider's browser-bound handles/state; show client and redirect hostname |
| Token replay at another service | RFC 8707 resource binding; verify audience on every request |
| CIMD SSRF | Enable `global_fetch_strictly_public`; use the provider's validated CIMD implementation; do not hand-roll fetches |
| DCR abuse | Rate limit and monitor registration; use CIMD as primary; apply registration policy callbacks |
| Account confusion | Stable opaque profile tool; use Entra `sub`, not email |
| OAuth outage blocks all access | Keep local/Claude development mode separate; monitor KV and identity provider; document emergency revocation/reconnect |
| Shared secrets remain active | Remove `TEST_AUTH_*` from production after migration and rotate any previously distributed test credential |

## 9. Recommendation

Implement OAuth in `apps/mcp` with **Cloudflare Workers OAuth Provider 1.2.4**,
same-Worker authorization/resource roles, **Entra ID (or the existing company IdP)
as the upstream human login**, `mcp:read` as the only scope, and both **CIMD and
DCR** enabled. Add the profile tool and per-tool security metadata before asking
OpenAI to scan the connector.

Do not publish the current Basic/API-key gate as an OpenAI integration. It is a
useful local test mechanism, but it is incompatible with ChatGPT's OAuth-only
production path and cannot provide the per-user authorization needed for an
internal knowledge base.

## 10. Sources

Primary sources consulted:

- OpenAI, *Authentication – Plugins*: <https://developers.openai.com/plugins/build/auth>
- OpenAI, *Build an MCP server*: <https://developers.openai.com/apps-sdk/build/mcp-server>
- OpenAI, *Create custom MCP server*: <https://developers.openai.com/api/docs/guides/custom-mcp-server>
- MCP, *Authorization specification 2026-07-28*: <https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization>
- Cloudflare, `workers-oauth-provider` README: <https://github.com/cloudflare/workers-oauth-provider>
- Cloudflare provider, *Authorization server reference*: <https://github.com/cloudflare/workers-oauth-provider/blob/main/docs/authorization-server.md>
- Cloudflare provider, *MCP authorization discovery*: <https://github.com/cloudflare/workers-oauth-provider/blob/main/docs/mcp-discovery.md>
- Cloudflare provider, *Building a consent page*: <https://github.com/cloudflare/workers-oauth-provider/blob/main/docs/consent-page.md>
- Cloudflare Agents, *Securing MCP servers*: `node_modules/agents/docs/securing-mcp-servers.md`
- Repository implementation: `apps/mcp/src/worker.ts`, `apps/mcp/src/auth/test-auth.ts`, `apps/mcp/src/mcp/server.ts`, and `apps/mcp/README.md`

OpenAI and MCP behavior is evolving. Re-check the production ChatGPT management
page for the exact redirect URI and current auth mode immediately before creating
the OAuth client or submitting the connector.
