import {afterAll, beforeAll, expect, test} from 'bun:test';
import {PGlite} from '@electric-sql/pglite';
import {drizzle} from 'drizzle-orm/pglite';
import {migrate} from 'drizzle-orm/pglite/migrator';
import {eq} from 'drizzle-orm';
import {drizzleAdapter} from '@better-auth/drizzle-adapter';
import * as schema from '@inelcom/db/schema';
import type {EmailMessage} from '@inelcom/email';
import {createAccessStore} from '../src/access-store';
import {createPortalAuth} from '../src/portal';
import {createAdminService} from '../src/admin';

const postgres = new PGlite();
const database = drizzle(postgres, {schema});
const access = createAccessStore(database, 'admin@example.com');
const codes = new Map<string, string>();
const messages: EmailMessage[] = [];
let failEmail = false;
const resource = 'https://mcp.example.com/mcp';
const auth = createPortalAuth({
	baseUrl: 'https://sai.example.com',
	secret: 'admin-tests-only-secret-over-thirty-two-characters',
	database: drizzleAdapter(database, {provider: 'pg', schema}),
	access,
	async mailer(message) {
		const code = message.text.match(/\b[0-9]{6}\b/)?.[0];
		if (code) {
			codes.set(message.to, code);
		}
	}
});
const admin = createAdminService({
	database,
	auth,
	access,
	resource,
	baseUrl: 'https://sai.example.com',
	async mailer(message) {
		if (failEmail) {
			throw new Error('Private SMTP diagnostic');
		}
		messages.push(message);
	}
});
let adminHeaders = new Headers();
let memberHeaders = new Headers();
let adminId = '';
let memberId = '';
async function login(email: string) {
	await auth.api.sendVerificationOTP({body: {email, type: 'sign-in'}});
	const code = codes.get(email);
	if (!code) {
		throw new Error('No code sent');
	}
	const response = await auth.api.signInEmailOTP({
		body: {email, otp: code},
		asResponse: true
	});
	const cookie = response.headers.get('set-cookie');
	if (!cookie) {
		throw new Error('No session cookie');
	}
	return new Headers({cookie});
}
beforeAll(async () => {
	await migrate(database, {
		migrationsFolder: new URL(
			'./drizzle',
			import.meta.resolve('@inelcom/db/package.json')
		).pathname
	});
	adminHeaders = await login('admin@example.com');
	const session = await auth.api.getSession({headers: adminHeaders});
	if (!session) {
		throw new Error('No administrator session');
	}
	adminId = session.user.id;
	await admin.invite(adminHeaders, {email: 'member@inelcom.es'});
	memberHeaders = await login('member@inelcom.es');
	const memberSession = await auth.api.getSession({headers: memberHeaders});
	if (!memberSession) {
		throw new Error('No member session');
	}
	memberId = memberSession.user.id;
});
afterAll(async () => {
	await postgres.close();
});

test('anonymous callers and ordinary members cannot read or mutate admin data', async () => {
	const count = messages.length;
	for (const headers of [new Headers(), memberHeaders]) {
		await expect(admin.snapshot(headers)).rejects.toThrow('administrador');
		await expect(
			admin.invite(headers, {email: 'unauthorized@inelcom.es'})
		).rejects.toThrow('administrador');
		await expect(admin.resend(headers, {id: 'unknown'})).rejects.toThrow(
			'administrador'
		);
		await expect(admin.cancel(headers, {id: 'unknown'})).rejects.toThrow(
			'administrador'
		);
		await expect(
			admin.changeAccess(headers, {userId: memberId, action: 'disable'})
		).rejects.toThrow('administrador');
	}
	expect(messages).toHaveLength(count);
});

test('company invitation sends the login URL, rejects duplicates, and supports resend and cancel', async () => {
	await expect(
		admin.invite(adminHeaders, {email: 'other@gmail.com'})
	).rejects.toThrow('correo');
	await admin.invite(adminHeaders, {email: 'NEW@CSDMAIL.INELCOM.ES'});
	const [created] = await database
		.select()
		.from(schema.invitation)
		.where(eq(schema.invitation.email, 'new@csdmail.inelcom.es'));
	if (!created) {
		throw new Error('No invitation');
	}
	expect(messages.at(-1)?.text).toContain('https://sai.example.com/login');
	expect(messages.at(-1)?.to).toBe('new@csdmail.inelcom.es');
	await expect(
		admin.invite(adminHeaders, {email: created.email})
	).rejects.toThrow('pendiente');
	await admin.resend(adminHeaders, {id: created.id});
	const [renewed] = await database
		.select()
		.from(schema.invitation)
		.where(eq(schema.invitation.id, created.id));
	expect(renewed?.expiresAt).not.toEqual(created.expiresAt);
	await admin.cancel(adminHeaders, {id: created.id});
	expect(await access.canLogin(created.email)).toBe(false);
	await expect(admin.resend(adminHeaders, {id: created.id})).rejects.toThrow(
		'reenviar'
	);
	await admin.invite(adminHeaders, {email: created.email});
	expect(await access.canLogin(created.email)).toBe(true);
});

test('SMTP failure preserves the invitation for explicit retry and never exposes diagnostics', async () => {
	failEmail = true;
	const result = await admin.invite(adminHeaders, {email: 'retry@inelcom.es'});
	expect(result).toEqual({delivered: false});
	failEmail = false;
	const [invitation] = await database
		.select()
		.from(schema.invitation)
		.where(eq(schema.invitation.email, 'retry@inelcom.es'));
	if (!invitation) {
		throw new Error('Missing persisted invitation');
	}
	expect(await admin.resend(adminHeaders, {id: invitation.id})).toEqual({
		delivered: true
	});
});

test('accepted invitations cannot be resent or cancelled; existing members cannot be invited again', async () => {
	const [invitation] = await database
		.select()
		.from(schema.invitation)
		.where(eq(schema.invitation.email, 'member@inelcom.es'));
	if (!invitation) {
		throw new Error('Missing accepted invitation');
	}
	await expect(
		admin.resend(adminHeaders, {id: invitation.id})
	).rejects.toThrow();
	await expect(
		admin.cancel(adminHeaders, {id: invitation.id})
	).rejects.toThrow();
	await expect(
		admin.invite(adminHeaders, {email: invitation.email})
	).rejects.toThrow();
	const snapshot = await admin.snapshot(adminHeaders);
	expect(snapshot.invitations.some(value => value.status === 'accepted')).toBe(
		true
	);
	expect(snapshot.members.some(value => value.userId === memberId)).toBe(true);
	expect(JSON.stringify(snapshot)).not.toContain('tokenHash');
});

test('revocation invalidates grants, OAuth tokens and consent; restoring requires fresh authorization', async () => {
	const now = new Date();
	await database.insert(schema.oauthClient).values({
		id: 'client-row',
		clientId: 'client',
		redirectUris: ['https://client.example.com/callback']
	});
	await database
		.insert(schema.mcpGrant)
		.values({id: 'grant', userId: memberId, clientId: 'client', generation: 0});
	await database.insert(schema.oauthRefreshToken).values({
		id: 'refresh',
		token: 'test-refresh',
		clientId: 'client',
		userId: memberId,
		scopes: ['mcp:read'],
		resources: [resource],
		createdAt: now,
		expiresAt: new Date(Date.now() + 60000)
	});
	await database.insert(schema.oauthAccessToken).values({
		id: 'access',
		token: 'test-access',
		clientId: 'client',
		userId: memberId,
		refreshId: 'refresh',
		scopes: ['mcp:read'],
		resources: [resource],
		createdAt: now,
		expiresAt: new Date(Date.now() + 60000)
	});
	await database.insert(schema.oauthConsent).values({
		id: 'consent',
		clientId: 'client',
		userId: memberId,
		scopes: ['mcp:read'],
		resources: [resource],
		createdAt: now,
		updatedAt: now
	});
	await admin.changeAccess(adminHeaders, {userId: memberId, action: 'revoke'});
	const [revoked] = await database
		.select()
		.from(schema.mcpPermission)
		.where(eq(schema.mcpPermission.userId, memberId));
	expect(revoked?.allowed).toBe(false);
	expect(revoked?.generation).toBe(1);
	expect(
		(await database.select().from(schema.oauthRefreshToken))[0]?.revoked
	).toBeInstanceOf(Date);
	expect(
		(await database.select().from(schema.oauthAccessToken))[0]?.revoked
	).toBeInstanceOf(Date);
	expect(await database.select().from(schema.oauthConsent)).toHaveLength(0);
	await admin.changeAccess(adminHeaders, {userId: memberId, action: 'restore'});
	const [restored] = await database
		.select()
		.from(schema.mcpPermission)
		.where(eq(schema.mcpPermission.userId, memberId));
	expect(restored?.allowed).toBe(true);
	const [grant] = await database.select().from(schema.mcpGrant);
	expect(grant?.revokedAt).toBeInstanceOf(Date);
	expect(grant?.generation).not.toBe(restored?.generation);
});

test('failed changes roll back all side effects; administrators cannot remove their own access', async () => {
	await expect(
		admin.changeAccess(adminHeaders, {userId: adminId, action: 'disable'})
	).rejects.toThrow('propio');
	await database
		.update(schema.mcpPermission)
		.set({generation: 2147483647})
		.where(eq(schema.mcpPermission.userId, memberId));
	await expect(
		admin.changeAccess(adminHeaders, {userId: memberId, action: 'disable'})
	).rejects.toThrow();
	expect((await access.membership(memberId))?.status).toBe('active');
	expect(await auth.api.getSession({headers: memberHeaders})).not.toBeNull();
	await database
		.update(schema.mcpPermission)
		.set({generation: 2})
		.where(eq(schema.mcpPermission.userId, memberId));
});

test('disabling a member repairs a missing MCP permission row', async () => {
	const orphanId = 'member-without-permission';
	await database.insert(schema.user).values({
		id: orphanId,
		name: 'Orphan',
		email: 'orphan@inelcom.es',
		emailVerified: true
	});
	await database.insert(schema.portalMembership).values({userId: orphanId});

	await admin.changeAccess(adminHeaders, {userId: orphanId, action: 'disable'});

	const [permission] = await database
		.select()
		.from(schema.mcpPermission)
		.where(eq(schema.mcpPermission.userId, orphanId));
	expect(permission?.allowed).toBe(false);
	expect(permission?.generation).toBe(1);
	const [membership] = await database
		.select()
		.from(schema.portalMembership)
		.where(eq(schema.portalMembership.userId, orphanId));
	expect(membership?.status).toBe('disabled');
});

test('disabling membership closes existing sessions and cannot be undone by restoring only MCP permission', async () => {
	await admin.changeAccess(adminHeaders, {userId: memberId, action: 'disable'});
	expect(await access.membership(memberId)).toBeNull();
	expect(await auth.api.getSession({headers: memberHeaders})).toBeNull();
	await expect(
		admin.changeAccess(adminHeaders, {userId: memberId, action: 'restore'})
	).rejects.toThrow();
	const snapshot = await admin.snapshot(adminHeaders);
	expect(
		snapshot.audit.some(
			value =>
				value.action === 'disabled' && value.subject === 'member@inelcom.es'
		)
	).toBe(true);
});

test('an administrator with a subsequently disabled membership loses backend access immediately', async () => {
	await database
		.update(schema.portalMembership)
		.set({status: 'disabled'})
		.where(eq(schema.portalMembership.userId, adminId));
	await expect(admin.snapshot(adminHeaders)).rejects.toThrow('administrador');
	await expect(
		admin.invite(adminHeaders, {email: 'after-disable@inelcom.es'})
	).rejects.toThrow('administrador');
});
