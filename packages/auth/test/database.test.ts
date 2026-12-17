import {afterAll, beforeAll, expect, test} from 'bun:test';
import {PGlite} from '@electric-sql/pglite';
import {drizzle} from 'drizzle-orm/pglite';
import {migrate} from 'drizzle-orm/pglite/migrator';
import {drizzleAdapter} from '@better-auth/drizzle-adapter';
import {createSchemaAuth} from '../src/schema-auth-fixture';
import * as schema from '@inelcom/db/schema';

const postgres = new PGlite();
const database = drizzle(postgres, {schema});
const migrationsFolder = new URL(
	'./drizzle',
	import.meta.resolve('@inelcom/db/package.json')
).pathname;

beforeAll(async () => {
	await migrate(database, {migrationsFolder});
});

afterAll(async () => {
	await postgres.close();
});

test('migrations apply once and Better Auth can sign in using the generated Drizzle schema', async () => {
	await migrate(database, {migrationsFolder});
	let deliveredCode = '';
	const auth = createSchemaAuth({
		baseUrl: 'https://sai.pauchiner.dev',
		resource: 'https://mcp.sai.pauchiner.dev/mcp',
		secret: 'database-integration-test-secret-never-deploy',
		database: drizzleAdapter(database, {provider: 'pg', schema}),
		async sendCode(_email, code) {
			deliveredCode = code;
		}
	});
	const email = 'database-test@inelcom.es';
	await auth.api.sendVerificationOTP({body: {email, type: 'sign-in'}});
	expect(deliveredCode.length).toBeGreaterThan(0);
	const login = await auth.api.signInEmailOTP({
		body: {email, otp: deliveredCode}
	});
	expect(login.user.email).toBe(email);
	const sessions = await database.select().from(schema.session);
	expect(sessions).toHaveLength(1);
	const resources = await database.select().from(schema.oauthResource);
	expect(resources.map(resource => resource.identifier)).toContain(
		'https://mcp.sai.pauchiner.dev/mcp'
	);
});
