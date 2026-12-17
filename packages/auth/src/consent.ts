import {oauthScopes} from './policy';
import {sql} from 'drizzle-orm';
import {verifyOAuthQueryParams} from '@better-auth/oauth-provider';
import {z} from 'zod';
import type {AccessExecutor} from './access-store';
import type {createOAuthAccess} from './oauth-access';
import type {createPortalAuth} from './portal';

export const consentInput = z.object({query: z.string().min(1).max(12000)});
export const consentDecisionInput = consentInput.extend({accept: z.boolean()});

export function createConsentService(options: {
	auth: ReturnType<typeof createPortalAuth>;
	database: AccessExecutor;
	oauthAccess: ReturnType<typeof createOAuthAccess>;
	secret: string;
	resource: string;
}) {
	async function review(headers: Headers, query: string) {
		consentInput.parse({query});
		if (!(await verifyOAuthQueryParams(query, options.secret))) {
			throw new Error(
				'La solicitud de autorización ha caducado o no es válida.'
			);
		}
		const session = await options.auth.api.getSession({headers});
		if (!session) {
			throw new Error('Inicia sesión para autorizar la conexión.');
		}
		await options.oauthAccess.reference(session.user.id);
		const parameters = new URLSearchParams(query);
		const clientId = parameters.get('client_id');
		const redirect = parameters.get('redirect_uri');
		const scopes = (parameters.get('scope') ?? '').split(' ').filter(Boolean);
		if (
			!clientId ||
			!redirect ||
			parameters.getAll('resource').length !== 1 ||
			parameters.get('resource') !== options.resource ||
			!scopes.includes('mcp:read') ||
			scopes.some(scope => !oauthScopes.includes(scope))
		) {
			throw new Error('Los permisos solicitados no son válidos para SAI.');
		}
		const result = await options.database.execute(
			sql`select name, redirect_uris as redirects from oauth_client where client_id = ${clientId} and coalesce(disabled, false) = false`
		);
		const client = z
			.object({name: z.string().nullable(), redirects: z.array(z.string())})
			.optional()
			.parse(result.rows[0]);
		if (!client?.redirects.includes(redirect)) {
			throw new Error('El cliente OAuth no es válido.');
		}
		return {
			clientName: client.name || 'Cliente MCP',
			redirectOrigin: new URL(redirect).origin,
			email: session.user.email,
			scopes
		};
	}
	async function decide(
		headers: Headers,
		input: z.input<typeof consentDecisionInput>
	) {
		const {query, accept} = consentDecisionInput.parse(input);
		await review(headers, query);
		const result = await options.auth.api.oauth2Consent({
			headers,
			body: {accept, oauth_query: query}
		});
		return z.object({url: z.string()}).parse(result);
	}
	return {review, decide};
}
