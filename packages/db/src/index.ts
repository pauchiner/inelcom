import {neon} from '@neondatabase/serverless';
import {drizzle} from 'drizzle-orm/neon-http';
import * as schema from './schema';

/** Server-only database client. Call from a backend with its own connection secret. */
export function createDatabase(databaseUrl: string) {
	return drizzle(neon(databaseUrl), {schema});
}
