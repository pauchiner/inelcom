import {createRemoteJWKSet, jwtVerify} from 'jose';
import type {JWTVerifyGetKey} from 'jose';
import {sql} from 'drizzle-orm';
import {z} from 'zod';
import type {AccessExecutor} from './access-store';

const claimsSchema = z.object({
	sub: z.string(),
	azp: z.string(),
	scope: z.string(),
	sai_user_id: z.string(),
	sai_grant_id: z.string(),
	sai_generation: z.number().int().nonnegative()
});
const profileSchema = z.object({
	id: z.string(),
	name: z.string().nullable(),
	email: z.string().nullable()
});
export type McpProfile = z.infer<typeof profileSchema>;
export type McpRequestContext = {
	profile: McpProfile;
	scopes: string[];
};

export function createMcpProtection(options: {
	issuer: string;
	resource: string;
	database: AccessExecutor;
	keySet?: JWTVerifyGetKey;
}) {
	const metadataUrl = new URL(
		'/.well-known/oauth-protected-resource/mcp',
		options.resource
	).href;
	const keySet =
		options.keySet ?? createRemoteJWKSet(new URL(`${options.issuer}/jwks`));
	function challenge(error?: 'invalid_token' | 'insufficient_scope') {
		return new Response(null, {
			status: error === 'insufficient_scope' ? 403 : 401,
			headers: {
				'WWW-Authenticate': `Bearer resource_metadata="${metadataUrl}", scope="mcp:read"${error ? `, error="${error}"` : ''}`,
				'Cache-Control': 'no-store'
			}
		});
	}
	const metadata = () =>
		Response.json(
			{
				resource: options.resource,
				authorization_servers: [options.issuer],
				scopes_supported: ['mcp:read', 'profile', 'email'],
				bearer_methods_supported: ['header']
			},
			{headers: {'Cache-Control': 'public, max-age=300'}}
		);
	async function protect(
		request: Request,
		handler: (context: McpRequestContext) => Promise<Response>
	) {
		const token = request.headers
			.get('authorization')
			?.match(/^Bearer ([^\s]+)$/i)?.[1];
		if (!token) {
			return challenge();
		}
		let claims: z.infer<typeof claimsSchema>;
		try {
			const verified = await jwtVerify(token, keySet, {
				issuer: options.issuer,
				audience: options.resource,
				typ: 'at+jwt',
				algorithms: ['EdDSA', 'RS256', 'ES256'],
				requiredClaims: ['sub', 'exp', 'iat', 'azp']
			});
			claims = claimsSchema.parse(verified.payload);
		} catch {
			return challenge('invalid_token');
		}
		if (!claims.scope.split(' ').includes('mcp:read')) {
			return challenge('insufficient_scope');
		}
		if (claims.sub !== claims.sai_user_id) {
			return challenge('invalid_token');
		}
		const scopes = claims.scope.split(' ').filter(Boolean);
		const wantsProfile = scopes.includes('profile') && scopes.includes('email');
		let profile: McpProfile | undefined;
		try {
			const name = wantsProfile ? sql`u.name` : sql`null`;
			const email = wantsProfile ? sql`u.email` : sql`null`;
			const result = await options.database.execute(sql`
				select u.id, ${name} as name, ${email} as email from mcp_grant g
				join mcp_permission p on p.user_id = g.user_id
				join portal_membership m on m.user_id = g.user_id
				join "user" u on u.id = g.user_id join oauth_client c on c.client_id = g.client_id
				where g.id = ${claims.sai_grant_id} and g.user_id = ${claims.sai_user_id}
				and g.client_id = ${claims.azp} and g.generation = ${claims.sai_generation}
				and p.generation = g.generation and p.allowed = true and g.revoked_at is null
				and m.status = 'active' and u.email_verified = true and coalesce(c.disabled, false) = false
			`);
			profile = profileSchema.optional().parse(result.rows[0]);
		} catch {
			return Response.json(
				{error: 'temporarily_unavailable'},
				{status: 503, headers: {'Cache-Control': 'no-store'}}
			);
		}
		if (!profile) {
			return challenge('invalid_token');
		}
		return handler({
			profile,
			scopes
		});
	}
	return {protect, metadata};
}
