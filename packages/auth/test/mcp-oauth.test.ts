import {afterAll, beforeAll, expect, test} from 'bun:test';
import {PGlite} from '@electric-sql/pglite';
import {drizzle} from 'drizzle-orm/pglite';
import {migrate} from 'drizzle-orm/pglite/migrator';
import {drizzleAdapter} from '@better-auth/drizzle-adapter';
import {createLocalJWKSet, SignJWT, generateKeyPair} from 'jose';
import {eq} from 'drizzle-orm';
import {z} from 'zod';
import * as schema from '@inelcom/db/schema';
import {createAccessStore} from '../src/access-store';
import {createOAuthAccess} from '../src/oauth-access';
import {createPortalAuth, createPortalHandler} from '../src/portal';
import {createAdminService} from '../src/admin';
import {createConsentService} from '../src/consent';
import {createMcpProtection} from '../src/mcp';

const postgres = new PGlite();
const database = drizzle(postgres, {schema});
const baseUrl = 'https://sai.example.com';
const resource = 'https://mcp.example.com/mcp';
const secret = 'oauth-production-integration-test-secret-only';
const access = createAccessStore(database, 'admin@example.com');
const oauthAccess = createOAuthAccess(database, access);
const codes = new Map<string, string>();
const auth = createPortalAuth({
	baseUrl,
	resource,
	secret,
	database: drizzleAdapter(database, {provider: 'pg', schema}),
	access,
	oauthAccess,
	async mailer(message) {
		const code = message.text.match(/\b\d{6}\b/)?.[0];
		if (code) {
			codes.set(message.to, code);
		}
	}
});
const portal = createPortalHandler(auth, access);
const consent = createConsentService({
	auth,
	database,
	oauthAccess,
	secret,
	resource
});
const admin = createAdminService({
	auth,
	database,
	access,
	baseUrl,
	resource,
	async mailer() {}
});
let administrator = new Headers();
let member = new Headers();
let memberId = '';
let clientId = '';
const callback = 'https://client.example.com/callback';
const tokensSchema = z.object({
	access_token: z.string(),
	refresh_token: z.string()
});

async function request(
	path: string,
	body?: Record<string, unknown> | URLSearchParams,
	headers = new Headers()
) {
	const combined = new Headers(headers);
	combined.set('origin', baseUrl);
	if (body) {
		combined.set(
			'content-type',
			body instanceof URLSearchParams
				? 'application/x-www-form-urlencoded'
				: 'application/json'
		);
	}
	return portal(
		new Request(baseUrl + path, {
			method: body ? 'POST' : 'GET',
			headers: combined,
			body:
				body instanceof URLSearchParams
					? body
					: body
						? JSON.stringify(body)
						: undefined
		})
	);
}
async function login(email: string) {
	await auth.api.sendVerificationOTP({body: {email, type: 'sign-in'}});
	const code = codes.get(email);
	if (!code) {
		throw new Error('No code');
	}
	const response = await auth.api.signInEmailOTP({
		body: {email, otp: code},
		asResponse: true
	});
	const cookie = response.headers.get('set-cookie');
	if (!cookie) {
		throw new Error('No cookie');
	}
	return new Headers({cookie});
}
async function authorization(headers = member, prompt?: string) {
	const verifier = 'a-long-test-verifier-with-at-least-forty-three-characters';
	const digest = await crypto.subtle.digest(
		'SHA-256',
		new TextEncoder().encode(verifier)
	);
	const parameters = new URLSearchParams({
		client_id: clientId,
		response_type: 'code',
		redirect_uri: callback,
		resource,
		scope: 'mcp:read offline_access',
		state: 'state',
		...(prompt ? {prompt} : {}),
		code_challenge: Buffer.from(digest).toString('base64url'),
		code_challenge_method: 'S256'
	});
	const response = await request(
		`/api/auth/oauth2/authorize?${parameters}`,
		undefined,
		headers
	);
	const location = response.headers.get('location');
	if (!location) {
		throw new Error(
			`No authorization redirect: ${response.status} ${await response.text()}`
		);
	}
	return {verifier, url: new URL(location, baseUrl)};
}
async function authorize() {
	const flow = await authorization();
	expect(flow.url.pathname).toBe('/consent');
	const query = flow.url.search.slice(1);
	const review = await consent.review(member, query);
	expect(review.redirectOrigin).toBe('https://client.example.com');
	const result = await consent.decide(member, {query, accept: true});
	const redirect = new URL(result.url);
	expect(redirect.searchParams.get('iss')).toBe(`${baseUrl}/api/auth`);
	const code = redirect.searchParams.get('code');
	if (!code) {
		throw new Error('No code returned');
	}
	const response = await request(
		'/api/auth/oauth2/token',
		new URLSearchParams({
			grant_type: 'authorization_code',
			client_id: clientId,
			code,
			code_verifier: flow.verifier,
			redirect_uri: callback,
			resource
		})
	);
	const body: unknown = await response.json();
	if (!response.ok) {
		throw new Error(JSON.stringify(body));
	}
	return tokensSchema.parse(body);
}
async function protection() {
	const response = await request('/api/auth/jwks');
	const keys = z
		.object({keys: z.array(z.record(z.string(), z.unknown()))})
		.parse(await response.json());
	return createMcpProtection({
		issuer: `${baseUrl}/api/auth`,
		resource,
		database,
		keySet: createLocalJWKSet(keys)
	});
}
async function read(token: string) {
	return (await protection()).protect(
		new Request(resource, {headers: {authorization: `Bearer ${token}`}}),
		async context => Response.json(context.profile)
	);
}
beforeAll(async () => {
	await migrate(database, {
		migrationsFolder: new URL(
			'./drizzle',
			import.meta.resolve('@inelcom/db/package.json')
		).pathname
	});
	administrator = await login('admin@example.com');
	await admin.invite(administrator, {email: 'member@inelcom.es'});
	member = await login('member@inelcom.es');
	const session = await auth.api.getSession({headers: member});
	if (!session) {
		throw new Error('No member session');
	}
	memberId = session.user.id;
	const registration = await request('/api/auth/oauth2/register', {
		client_name: 'Test connector',
		redirect_uris: [callback],
		grant_types: ['authorization_code', 'refresh_token'],
		response_types: ['code'],
		token_endpoint_auth_method: 'none',
		scope: 'mcp:read offline_access'
	});
	expect(registration.status).toBe(201);
	clientId = z
		.object({client_id: z.string()})
		.parse(await registration.json()).client_id;
});
afterAll(async () => {
	await postgres.close();
});

test('standards-based discovery and unauthenticated challenge point at the configured issuer', async () => {
	const discovery = await request(
		'/.well-known/oauth-authorization-server/api/auth'
	);
	expect(discovery.status).toBe(200);
	const metadata = z
		.object({
			issuer: z.string(),
			registration_endpoint: z.string(),
			code_challenge_methods_supported: z.array(z.string())
		})
		.parse(await discovery.json());
	expect(metadata.issuer).toBe(`${baseUrl}/api/auth`);
	expect(metadata.code_challenge_methods_supported).toContain('S256');
	const guard = await protection();
	const response = await guard.protect(
		new Request(resource),
		async () => new Response('private knowledge')
	);
	expect(response.status).toBe(401);
	expect(response.headers.get('www-authenticate')).toContain(
		'/.well-known/oauth-protected-resource/mcp'
	);
});

test('consent rejects tampering and supports explicit denial', async () => {
	const flow = await authorization();
	const query = flow.url.search.slice(1);
	await expect(
		consent.review(member, query.replace('state=state', 'state=forged'))
	).rejects.toThrow();
	const denied = await consent.decide(member, {query, accept: false});
	expect(new URL(denied.url).searchParams.get('error')).toBe('access_denied');
});

test('authorization code, PKCE and refresh preserve grant identity; revocation and restore never revive old tokens', async () => {
	const tokens = await authorize();
	expect((await read(tokens.access_token)).status).toBe(200);
	const refreshedResponse = await request(
		'/api/auth/oauth2/token',
		new URLSearchParams({
			grant_type: 'refresh_token',
			client_id: clientId,
			refresh_token: tokens.refresh_token,
			resource
		})
	);
	const refreshed = tokensSchema.parse(await refreshedResponse.json());
	expect((await read(refreshed.access_token)).status).toBe(200);
	await admin.changeAccess(administrator, {userId: memberId, action: 'revoke'});
	expect((await read(refreshed.access_token)).status).toBe(401);
	await admin.changeAccess(administrator, {
		userId: memberId,
		action: 'restore'
	});
	expect((await read(refreshed.access_token)).status).toBe(401);
	const oldRefresh = await request(
		'/api/auth/oauth2/token',
		new URLSearchParams({
			grant_type: 'refresh_token',
			client_id: clientId,
			refresh_token: refreshed.refresh_token,
			resource
		})
	);
	expect(oldRefresh.status).toBe(400);
	// Even a stale refresh token that survived an in-flight race cannot upgrade its generation.
	await database
		.update(schema.oauthRefreshToken)
		.set({revoked: null})
		.where(eq(schema.oauthRefreshToken.userId, memberId));
	const staleRefresh = await request(
		'/api/auth/oauth2/token',
		new URLSearchParams({
			grant_type: 'refresh_token',
			client_id: clientId,
			refresh_token: refreshed.refresh_token,
			resource
		})
	);
	expect(staleRefresh.status).not.toBe(200);
	const fresh = await authorize();
	expect((await read(fresh.access_token)).status).toBe(200);
	await database
		.update(schema.portalMembership)
		.set({status: 'disabled'})
		.where(eq(schema.portalMembership.userId, memberId));
	expect((await read(fresh.access_token)).status).toBe(401);
});

test('wrong token type, key, audience, issuer, expiry, scope and database outages fail closed', async () => {
	const {privateKey, publicKey} = await generateKeyPair('RS256');
	const now = Math.floor(Date.now() / 1000);
	const payload = {
		sub: memberId,
		azp: clientId,
		scope: 'mcp:read',
		sai_user_id: memberId,
		sai_grant_id: 'forged',
		sai_generation: 0
	};
	async function signed(
		overrides: {
			typ?: string;
			audience?: string;
			issuer?: string;
			expires?: number;
			scope?: string;
			saiUserId?: string;
		} = {}
	) {
		return new SignJWT({
			...payload,
			scope: overrides.scope ?? payload.scope,
			sai_user_id: overrides.saiUserId ?? payload.sai_user_id
		})
			.setProtectedHeader({alg: 'RS256', typ: overrides.typ ?? 'at+jwt'})
			.setIssuer(overrides.issuer ?? `${baseUrl}/api/auth`)
			.setAudience(overrides.audience ?? resource)
			.setIssuedAt(now)
			.setExpirationTime(overrides.expires ?? now + 300)
			.sign(privateKey);
	}
	const unavailable = createMcpProtection({
		issuer: `${baseUrl}/api/auth`,
		resource,
		keySet: async () => publicKey,
		database: {
			execute: async () => {
				throw new Error('database unavailable');
			}
		}
	});
	for (const overrides of [
		{typ: 'JWT'},
		{audience: 'https://other.example.com/mcp'},
		{issuer: 'https://other.example.com/api/auth'},
		{expires: now - 1},
		{saiUserId: 'another-user'}
	]) {
		const token = await signed(overrides);
		expect(
			(
				await unavailable.protect(
					new Request(resource, {headers: {authorization: `Bearer ${token}`}}),
					async () => new Response('private')
				)
			).status
		).toBe(401);
	}
	const valid = await signed();
	expect(
		(
			await unavailable.protect(
				new Request(resource, {headers: {authorization: `Bearer ${valid}`}}),
				async () => new Response('private')
			)
		).status
	).toBe(503);
	const wrongScope = await signed({scope: 'other:read'});
	expect(
		(
			await unavailable.protect(
				new Request(resource, {
					headers: {authorization: `Bearer ${wrongScope}`}
				}),
				async () => new Response('private')
			)
		).status
	).toBe(403);
	expect((await read(valid)).status).toBe(401);
});

test('an unauthenticated OAuth request survives email-code login and resumes at consent', async () => {
	await database
		.update(schema.portalMembership)
		.set({status: 'active'})
		.where(eq(schema.portalMembership.userId, memberId));
	const flow = await authorization(new Headers(), 'consent');
	expect(flow.url.pathname).toBe('/login');
	const email = 'member@inelcom.es';
	await auth.api.sendVerificationOTP({body: {email, type: 'sign-in'}});
	const code = codes.get(email);
	if (!code) {
		throw new Error('No login code');
	}
	const response = await request('/api/auth/sign-in/email-otp', {
		email,
		otp: code,
		oauth_query: flow.url.search.slice(1)
	});
	expect(response.status).toBe(200);
	const result = z.object({url: z.string()}).parse(await response.json());
	expect(new URL(result.url, baseUrl).pathname).toBe('/consent');
});

test('advertised introspection and UserInfo endpoints reach protocol authentication', async () => {
	const introspection = await request(
		'/api/auth/oauth2/introspect',
		new URLSearchParams({token: 'invalid'})
	);
	expect(introspection.status).not.toBe(404);
	expect(introspection.status).toBeGreaterThanOrEqual(400);
	const userinfo = await request('/api/auth/oauth2/userinfo');
	expect(userinfo.status).not.toBe(404);
	expect(userinfo.status).toBeGreaterThanOrEqual(400);
});
