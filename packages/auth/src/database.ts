import {createDatabase} from '@inelcom/db';
import * as schema from '@inelcom/db/schema';
import {drizzleAdapter} from '@better-auth/drizzle-adapter';

/** Better Auth-specific adapter; the database package remains auth-library independent. */
export function createAuthDatabase(databaseUrl: string) {
	return drizzleAdapter(createDatabase(databaseUrl), {
		provider: 'pg',
		schema,
		transaction: false
	});
}
