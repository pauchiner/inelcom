import {oauthScopes} from './policy';
export {resolvePortalOrigin} from './origin';
import {portalRateLimit} from './rate-limit';
import {betterAuth} from 'better-auth';
import type {BetterAuthOptions} from 'better-auth';
import {APIError} from 'better-auth/api';
import {emailOTP, jwt} from 'better-auth/plugins';
import {mcp} from '@better-auth/mcp';
import type {createOAuthAccess} from './oauth-access';
import type {Mailer} from '@inelcom/email';
import type {createAccessStore} from './access-store';

type PortalOptions = {
	baseUrl: string;
	resource?: string;
	trustedProxyCidrs?: string[];
	oauthAccess?: ReturnType<typeof createOAuthAccess>;
	secret: string;
	database: NonNullable<BetterAuthOptions['database']>;
	access: ReturnType<typeof createAccessStore>;
	mailer: Mailer;
};

export function createPortalAuth(options: PortalOptions) {
	return betterAuth({
		baseURL: options.baseUrl,
		advanced: {
			disableCSRFCheck: false,
			disableOriginCheck: false,
			...(options.trustedProxyCidrs
				? {
						ipAddress: {
							ipAddressHeaders: ['cf-connecting-ip'],
							trustedProxies: options.trustedProxyCidrs
						}
					}
				: {})
		},
		secret: options.secret,
		database: options.database,
		rateLimit: portalRateLimit,
		disabledPaths: ['/token'],
		session: {cookieCache: {enabled: false}},
		user: {changeEmail: {enabled: false}},
		databaseHooks: {
			user: {
				create: {
					before: async user => {
						if (
							!user.emailVerified ||
							!(await options.access.canLogin(user.email))
						) {
							throw new APIError('FORBIDDEN', {
								message: 'An active invitation is required'
							});
						}
					}
				}
			},
			session: {
				create: {
					before: async session => {
						if (!(await options.access.admitVerifiedUser(session.userId))) {
							throw new APIError('FORBIDDEN', {
								message: 'Portal access is unavailable'
							});
						}
					}
				}
			}
		},
		plugins: [
			jwt({disableSettingJwtHeader: true}),
			...(options.resource && options.oauthAccess
				? [
						mcp({
							resource: options.resource,
							loginPage: '/login',
							consentPage: '/consent',
							scopes: oauthScopes,
							grantTypes: ['authorization_code', 'refresh_token'],
							allowDynamicClientRegistration: true,
							allowUnauthenticatedClientRegistration: true,
							clientRegistrationDefaultScopes: ['mcp:read', 'offline_access'],
							accessTokenExpiresIn: 300,
							refreshTokenReuseInterval: 0,
							postLogin: {
								page: '/consent',
								shouldRedirect: async () => false,
								consentReferenceId: async ({user}) => {
									if (!options.oauthAccess) {
										throw new APIError('FORBIDDEN');
									}
									return options.oauthAccess.reference(user.id);
								}
							},
							extensions: [
								{
									claims: {
										accessToken: async ({user, client, referenceId}) => {
											if (!user || !options.oauthAccess) {
												throw new APIError('FORBIDDEN');
											}
											return options.oauthAccess.claims(
												user.id,
												client.clientId,
												referenceId
											);
										}
									}
								}
							]
						})
					]
				: []),
			emailOTP({
				expiresIn: 300,
				allowedAttempts: 3,
				storeOTP: 'hashed',
				async sendVerificationOTP({email, otp, type}) {
					// Return the same public response for invited and uninvited addresses.
					if (type !== 'sign-in' || !(await options.access.canLogin(email))) {
						return;
					}
					await options.mailer({
						to: email,
						subject: 'Tu código de acceso a SAI',
						text: `Tu código de acceso es: ${otp}\n\nCaduca en 5 minutos. Si no lo has solicitado, ignora este mensaje.`
					});
				}
			})
		]
	});
}

// Expose only the portal and OAuth protocol endpoints, never client administration.
const portalPaths = new Map([
	['/api/auth/email-otp/send-verification-otp', 'POST'],
	['/api/auth/sign-in/email-otp', 'POST'],
	['/api/auth/get-session', 'GET'],
	['/api/auth/sign-out', 'POST'],
	['/api/auth/jwks', 'GET'],
	['/api/auth/oauth2/authorize', 'GET'],
	['/api/auth/oauth2/consent', 'POST'],
	['/api/auth/oauth2/token', 'POST'],
	['/api/auth/oauth2/register', 'POST'],
	['/api/auth/oauth2/revoke', 'POST'],
	['/api/auth/oauth2/introspect', 'POST'],
	['/api/auth/oauth2/userinfo', 'GET'],
	['/api/auth/.well-known/openid-configuration', 'GET'],
	['/api/auth/oauth2/continue', 'POST']
]);

export function createPortalHandler(
	auth: ReturnType<typeof createPortalAuth>,
	access: ReturnType<typeof createAccessStore>
) {
	return async (request: Request) => {
		const path = new URL(request.url).pathname;
		if (
			portalPaths.get(path) !== request.method &&
			!(
				request.method === 'GET' &&
				(path === '/.well-known/oauth-authorization-server/api/auth' ||
					path === '/api/auth/.well-known/oauth-authorization-server')
			)
		) {
			return new Response('Not found', {status: 404});
		}
		if (path === '/api/auth/get-session') {
			const session = await auth.api.getSession({headers: request.headers});
			if (!session || !(await access.membership(session.user.id))) {
				return Response.json(null, {headers: {'Cache-Control': 'no-store'}});
			}
		}
		return auth.handler(request);
	};
}
