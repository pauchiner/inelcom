import {portalRateLimit} from './rate-limit';
import {betterAuth} from 'better-auth';
import type {BetterAuthOptions} from 'better-auth';
import {emailOTP, jwt} from 'better-auth/plugins';
import {mcp} from '@better-auth/mcp';

type SchemaAuthOptions = {
	baseUrl: string;
	resource: string;
	secret: string;
	database: NonNullable<BetterAuthOptions['database']>;
	sendCode: (email: string, code: string) => Promise<void>;
};

/** Test/schema-generation fixture. Never import this from a deployed module. */
export function createSchemaAuth(options: SchemaAuthOptions) {
	return betterAuth({
		baseURL: options.baseUrl,
		secret: options.secret,
		database: options.database,
		rateLimit: portalRateLimit,
		disabledPaths: ['/token'],
		plugins: [
			jwt({disableSettingJwtHeader: true}),
			emailOTP({
				async sendVerificationOTP({email, otp}) {
					await options.sendCode(email, otp);
				}
			}),
			mcp({
				loginPage: '/login',
				consentPage: '/consent',
				resource: options.resource,
				scopes: ['openid', 'profile', 'email', 'offline_access', 'mcp:read'],
				grantTypes: ['authorization_code', 'refresh_token'],
				allowDynamicClientRegistration: true,
				allowUnauthenticatedClientRegistration: true,
				clientRegistrationDefaultScopes: ['mcp:read', 'offline_access'],
				refreshTokenReuseInterval: 0
			})
		]
	});
}
