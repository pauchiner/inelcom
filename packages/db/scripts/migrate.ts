import {Pool} from 'pg';
import {drizzle} from 'drizzle-orm/node-postgres';
import {migrate} from 'drizzle-orm/node-postgres/migrator';
import {z} from 'zod';

const rawUrl = process.argv.includes('--stdin')
	? (await Bun.stdin.text()).trim()
	: process.env.DATABASE_URL;
const result = z
	.url()
	.refine(value => /^postgres(?:ql)?:/.test(value))
	.safeParse(rawUrl);

if (!result.success) {
	throw new Error(
		'Provide a PostgreSQL DATABASE_URL or use --stdin with a connection-string file'
	);
}

const pool = new Pool({
	connectionString: result.data,
	connectionTimeoutMillis: 15000
});
try {
	await migrate(drizzle(pool), {
		migrationsFolder: new URL('../drizzle', import.meta.url).pathname
	});
	process.stdout.write('Database migrations applied successfully.\n');
} catch {
	// Do not expose connection credentials in driver errors or stack traces.
	process.stderr.write(
		'Database migration failed. Check database connectivity, TLS, and migration permissions.\n'
	);
	process.exitCode = 1;
} finally {
	await pool.end();
}
