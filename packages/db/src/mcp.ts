import {neon} from '@neondatabase/serverless';
import {drizzle} from 'drizzle-orm/neon-http';

/**
 * Database adapter for the MCP Worker. The URL must belong to a restricted
 * database role that can read only the MCP authorization projection.
 */
export function createMcpDatabase(databaseUrl: string) {
	return drizzle(neon(databaseUrl));
}
