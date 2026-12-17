import {expect, test} from 'bun:test';
import {memoryAdapter} from 'better-auth/adapters/memory';
import {createLocalJWKSet, jwtVerify} from 'jose';
import {z} from 'zod';
import {createSchemaAuth} from '../src/schema-auth-fixture';

const baseUrl = 'https://sai.pauchiner.dev';
const resource = 'https://mcp.sai.pauchiner.dev/mcp';
const callback = 'https://client.example.com/callback';

function fixture() {
	const codes = new Map<string, string>();
	const auth = createSchemaAuth({
		baseUrl,
		resource,
		secret: 'oauth-spike-test-secret-only-32-characters-long',
		database: memoryAdapter({
			user: [],
			session: [],
			account: [],
			verification: [],
			jwks: [],
			oauthClient: [],
			oauthAccessToken: [],
			oauthRefreshToken: [],
			oauthConsent: [],
			oauthClientAssertion: [],
			oauthResource: [],
			rateLimit: [],
			oauthClientResource: []
		}),
		async sendCode(email, code) {
			codes.set(email, code);
		}
	});
	async function request(
		path: string,
		body?: Record<string, unknown> | URLSearchParams,
		cookie?: string
	) {
		return auth.handler(
			new Request(`${baseUrl}${path}`, {
				method: body ? 'POST' : 'GET',
				headers: {
					origin: baseUrl,
					...(body
						? {
								'content-type':
									body instanceof URLSearchParams
										? 'application/x-www-form-urlencoded'
										: 'application/json'
							}
						: {}),
					...(cookie ? {cookie} : {})
				},
				body:
					body instanceof URLSearchParams
						? body
						: body
							? JSON.stringify(body)
							: undefined
			})
		);
	}
	return {auth, codes, request};
}

test('email-code login, explicit consent, PKCE, resource binding and refresh', async () => {
	const {request, codes} = fixture();
	const email = 'employee@inelcom.es';
	const sent = await request('/api/auth/email-otp/send-verification-otp', {
		email,
		type: 'sign-in'
	});
	expect(sent.status).toBe(200);
	const code = codes.get(email);
	if (!code) {
		throw new Error('No sign-in code sent');
	}
	const signedIn = await request('/api/auth/sign-in/email-otp', {
		email,
		otp: code
	});
	expect(signedIn.status).toBe(200);
	const cookie = signedIn.headers.get('set-cookie');
	if (!cookie) {
		throw new Error('No session cookie issued');
	}
	const registration = await request('/api/auth/oauth2/register', {
		client_name: 'Local interoperability probe',
		redirect_uris: [callback],
		token_endpoint_auth_method: 'none',
		grant_types: ['authorization_code', 'refresh_token'],
		response_types: ['code'],
		scope: 'mcp:read offline_access'
	});
	expect(registration.status).toBe(201);
	const client = z
		.object({client_id: z.string()})
		.parse(await registration.json());
	const verifier = 'a-long-random-test-verifier-with-at-least-43-characters';
	const digest = await crypto.subtle.digest(
		'SHA-256',
		new TextEncoder().encode(verifier)
	);
	const challenge = Buffer.from(digest).toString('base64url');
	const parameters = new URLSearchParams({
		client_id: client.client_id,
		redirect_uri: callback,
		response_type: 'code',
		scope: 'mcp:read offline_access',
		resource,
		state: 'probe-state',
		code_challenge: challenge,
		code_challenge_method: 'S256'
	});
	const authorization = await request(
		`/api/auth/oauth2/authorize?${parameters}`,
		undefined,
		cookie
	);
	const location = authorization.headers.get('location');
	expect(authorization.status).toBe(302);
	if (!location) {
		throw new Error('No consent redirect');
	}
	const consentUrl = new URL(location, baseUrl);
	expect(consentUrl.pathname).toBe('/consent');
	const consent = await request(
		'/api/auth/oauth2/consent',
		{
			accept: true,
			oauth_query: consentUrl.searchParams.toString()
		},
		cookie
	);
	const consentResult = z.object({url: z.url()}).parse(await consent.json());
	expect(consent.status).toBe(200);
	const redirect = new URL(consentResult.url);
	expect(redirect.origin + redirect.pathname).toBe(callback);
	expect(redirect.searchParams.get('state')).toBe('probe-state');
	const authorizationCode = redirect.searchParams.get('code');
	if (!authorizationCode) {
		throw new Error('No authorization code');
	}
	const tokens = await request(
		'/api/auth/oauth2/token',
		new URLSearchParams({
			grant_type: 'authorization_code',
			client_id: client.client_id,
			code: authorizationCode,
			redirect_uri: callback,
			code_verifier: verifier,
			resource
		})
	);
	const tokenResult = z
		.object({access_token: z.string(), refresh_token: z.string()})
		.parse(await tokens.json());
	expect(tokens.status).toBe(200);
	expect(typeof tokenResult.access_token).toBe('string');
	expect(typeof tokenResult.refresh_token).toBe('string');
	const keys = z
		.object({keys: z.array(z.record(z.string(), z.unknown()))})
		.parse(await (await request('/api/auth/jwks')).json());
	const keySet = createLocalJWKSet(keys);
	const verified = await jwtVerify(tokenResult.access_token, keySet, {
		issuer: `${baseUrl}/api/auth`,
		audience: resource
	});
	expect(verified.payload.scope).toContain('mcp:read');
	await expect(
		jwtVerify(tokenResult.access_token, keySet, {
			issuer: `${baseUrl}/api/auth`,
			audience: 'https://another.example.com/mcp'
		})
	).rejects.toThrow();
	const refresh = new URLSearchParams({
		grant_type: 'refresh_token',
		client_id: client.client_id,
		refresh_token: tokenResult.refresh_token,
		resource
	});
	const refreshed = await request('/api/auth/oauth2/token', refresh);
	expect(refreshed.status).toBe(200);
	const rotated = z
		.object({refresh_token: z.string()})
		.parse(await refreshed.json());
	expect(rotated.refresh_token).not.toBe(tokenResult.refresh_token);
	const replay = await request('/api/auth/oauth2/token', refresh);
	expect(replay.status).toBe(400);
});

test('discovery advertises PKCE and DCR without claiming CIMD support', async () => {
	const {request} = fixture();
	const metadata = await request(
		'/api/auth/.well-known/oauth-authorization-server'
	);
	expect(metadata.status).toBe(200);
	const value = z
		.object({
			issuer: z.string(),
			code_challenge_methods_supported: z.array(z.string()),
			registration_endpoint: z.string(),
			client_id_metadata_document_supported: z.boolean().optional()
		})
		.parse(await metadata.json());
	expect(value.issuer).toBe(`${baseUrl}/api/auth`);
	expect(value.code_challenge_methods_supported).toContain('S256');
	expect(value.client_id_metadata_document_supported).not.toBe(true);
});
