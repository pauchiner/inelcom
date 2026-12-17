import type {BetterAuthOptions} from 'better-auth';

export const portalRateLimit: NonNullable<BetterAuthOptions['rateLimit']> = {
	enabled: true,
	storage: 'database',
	window: 60,
	max: 60,
	customRules: {
		'/email-otp/send-verification-otp': {window: 60, max: 3},
		'/sign-in/email-otp': {window: 60, max: 10},
		'/oauth2/register': {window: 60, max: 10},
		'/oauth2/authorize': {window: 60, max: 30},
		'/oauth2/consent': {window: 60, max: 30},
		'/oauth2/token': {window: 60, max: 30},
		'/oauth2/revoke': {window: 60, max: 30},
		'/oauth2/continue': {window: 60, max: 30}
	}
};
