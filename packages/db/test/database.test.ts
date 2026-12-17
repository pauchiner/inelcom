import {afterAll, beforeAll, expect, test} from 'bun:test';
import {PGlite} from '@electric-sql/pglite';
import {drizzle} from 'drizzle-orm/pglite';
import {migrate} from 'drizzle-orm/pglite/migrator';
import * as schema from '../src/schema';

const postgres = new PGlite();
const database = drizzle(postgres, {schema});
const migrationsFolder = new URL('../drizzle', import.meta.url).pathname;

beforeAll(async () => {
	await migrate(database, {migrationsFolder});
});
afterAll(async () => {
	await postgres.close();
});

test('recorded migrations can be reapplied', async () => {
	await migrate(database, {migrationsFolder});
});

test('membership and MCP permission default to least privilege and allow only one admin', async () => {
	await database.insert(schema.user).values([
		{id: 'first-admin', name: 'First', email: 'first@inelcom.es'},
		{id: 'second-admin', name: 'Second', email: 'second@inelcom.es'}
	]);
	await database
		.insert(schema.portalMembership)
		.values({userId: 'first-admin', role: 'admin'});
	await expect(
		database
			.insert(schema.portalMembership)
			.values({userId: 'second-admin', role: 'admin'})
			.execute()
	).rejects.toThrow();
	await database
		.insert(schema.portalMembership)
		.values({userId: 'second-admin'});
	const [permission] = await database
		.insert(schema.mcpPermission)
		.values({userId: 'second-admin'})
		.returning();
	expect(permission?.allowed).toBe(false);
	expect(permission?.generation).toBe(0);
	await expect(
		database
			.insert(schema.mcpPermission)
			.values({userId: 'missing-user'})
			.execute()
	).rejects.toThrow();
});

test('invitations reject duplicate pending emails and contradictory acceptance', async () => {
	const createdAt = new Date('2026-11-13T00:00:00Z');
	const expiresAt = new Date('2026-11-20T00:00:00Z');
	const invitation = {
		id: 'invite-first',
		email: 'invited@inelcom.es',
		createdAt,
		expiresAt
	};
	await database.insert(schema.invitation).values(invitation);
	await expect(
		database
			.insert(schema.invitation)
			.values({
				...invitation,
				id: 'invite-duplicate'
			})
			.execute()
	).rejects.toThrow();
	await expect(
		database
			.insert(schema.invitation)
			.values({
				...invitation,
				id: 'invite-accepted',
				email: 'accepted@inelcom.es',
				acceptedAt: createdAt
			})
			.execute()
	).rejects.toThrow();
	await expect(
		database
			.insert(schema.invitation)
			.values({
				...invitation,
				id: 'invite-uppercase',
				email: 'UPPER@inelcom.es'
			})
			.execute()
	).rejects.toThrow();
});

test('failed invitation acceptance rolls back membership and permission together', async () => {
	await database.insert(schema.user).values({
		id: 'rollback-user',
		name: 'Rollback',
		email: 'rollback@inelcom.es'
	});
	await expect(
		database.transaction(async transaction => {
			await transaction
				.insert(schema.portalMembership)
				.values({userId: 'rollback-user'});
			await transaction
				.insert(schema.mcpPermission)
				.values({userId: 'rollback-user', allowed: true, generation: -1});
		})
	).rejects.toThrow();
	const memberships = await database.query.portalMembership.findMany({
		where: (table, {eq}) => eq(table.userId, 'rollback-user')
	});
	expect(memberships).toHaveLength(0);
});

test('migration command rejects invalid input without disclosing its value', async () => {
	for (const value of ['', 'invalid-private-connection-value']) {
		const result = Bun.spawn({
			cmd: [
				process.execPath,
				new URL('../scripts/migrate.ts', import.meta.url).pathname,
				'--stdin'
			],
			stdin: new TextEncoder().encode(value),
			stdout: 'pipe',
			stderr: 'pipe'
		});
		const error = await new Response(result.stderr).text();
		expect(await result.exited).not.toBe(0);
		expect(error).toContain('Provide a PostgreSQL DATABASE_URL');
		if (value) {
			expect(error).not.toContain(value);
		}
	}
});
