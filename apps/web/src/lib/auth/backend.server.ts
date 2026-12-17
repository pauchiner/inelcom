import {createOAuthAccess} from '@inelcom/auth/oauth-access';
import {createConsentService} from '@inelcom/auth/consent';
import {getRequestUrl} from '@tanstack/react-start/server';
import {createAdminService} from '@inelcom/auth/admin';
import {createServerOnlyFn} from '@tanstack/react-start';
import {
	createPortalAuth,
	createPortalHandler,
	resolvePortalOrigin
} from '@inelcom/auth/portal';
import {createAccessStore} from '@inelcom/auth/access';
import {createAuthDatabase} from '@inelcom/auth/database';
import {createDatabase} from '@inelcom/db';
import {createSmtpMailer} from '@inelcom/email';
import {z} from 'zod';

const configurationSchema = z.object({
	DATABASE_URL: z.url(),
	AUTH_BASE_URL: z.url(),
	AUTH_SECRET: z.string().min(32),
	ADMIN_EMAIL: z.email(),
	SMTP_HOST: z.string().min(1).optional(),
	SMTP_PORT: z.coerce.number().int().positive().optional(),
	SMTP_SECURITY: z.union([z.literal('tls'), z.literal('starttls')]).optional(),
	SMTP_USERNAME: z.string().min(1).optional(),
	SMTP_PASSWORD: z.string().min(1).optional(),
	SMTP_FROM: z.email(),
	TRUSTED_PROXY_CIDRS: z.string().default(''),
	MCP_RESOURCE: z.url()
});

function isTrustedProxyCidr(value: string): boolean {
	const [address, prefix, ...extra] = value.split('/');
	if (!address || !prefix || extra.length > 0 || !/^\d+$/.test(prefix)) {
		return false;
	}
	const prefixLength = Number(prefix);
	if (z.ipv4().safeParse(address).success) {
		return prefixLength <= 32;
	}
	return z.ipv6().safeParse(address).success && prefixLength <= 128;
}

export const getPortalBackend = createServerOnlyFn(() => {
	const parsed = configurationSchema.safeParse(process.env);
	if (!parsed.success) {
		throw new Error('Portal authentication is not configured');
	}
	const configuration = parsed.data;
	const trustedProxyCidrs = configuration.TRUSTED_PROXY_CIDRS.split(',')
		.map(value => value.trim())
		.filter(Boolean);
	if (!trustedProxyCidrs.every(isTrustedProxyCidr)) {
		throw new Error('Trusted proxy CIDRs are invalid');
	}
	if (!import.meta.env.DEV && trustedProxyCidrs.length === 0) {
		throw new Error('Trusted proxy CIDRs are required in production');
	}
	const baseUrl = resolvePortalOrigin(
		configuration.AUTH_BASE_URL,
		getRequestUrl().href,
		import.meta.env.DEV
	);
	const database = createDatabase(configuration.DATABASE_URL);
	const access = createAccessStore(database, configuration.ADMIN_EMAIL);
	const {
		SMTP_HOST: host,
		SMTP_PORT: port,
		SMTP_SECURITY: security,
		SMTP_USERNAME: username,
		SMTP_PASSWORD: password
	} = configuration;
	if (!host || !port || !security || !username || !password) {
		throw new Error('SMTP configuration is required');
	}
	const mailer = createSmtpMailer({
		host,
		port,
		security,
		username,
		password,
		from: configuration.SMTP_FROM
	});

	const oauthAccess = createOAuthAccess(database, access);
	const auth = createPortalAuth({
		resource: configuration.MCP_RESOURCE,
		trustedProxyCidrs,
		oauthAccess,
		baseUrl,
		secret: configuration.AUTH_SECRET,
		database: createAuthDatabase(configuration.DATABASE_URL),
		access,
		mailer
	});
	const admin = createAdminService({
		database,
		auth,
		access,
		mailer,
		baseUrl,
		resource: configuration.MCP_RESOURCE
	});
	const consent = createConsentService({
		auth,
		database,
		oauthAccess,
		secret: configuration.AUTH_SECRET,
		resource: configuration.MCP_RESOURCE
	});
	return {
		auth,
		access,
		admin,
		consent,
		handler: createPortalHandler(auth, access)
	};
});
