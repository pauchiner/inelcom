import {sql} from 'drizzle-orm';
import type {SQLWrapper} from 'drizzle-orm';

const companyEmailDomains = ['inelcom.es', 'csdmail.inelcom.es'];
export const oauthScopes = [
	'mcp:read',
	'offline_access',
	'openid',
	'profile',
	'email'
];

export function isCompanyEmail(email: string) {
	const parts = email.split('@');
	return parts.length === 2 && companyEmailDomains.includes(parts[1] ?? '');
}

export function companyEmailPredicate(column: SQLWrapper) {
	return sql`split_part(${column}, '@', 2) in (${sql.join(
		companyEmailDomains.map(domain => sql`${domain}`),
		sql`, `
	)})`;
}
