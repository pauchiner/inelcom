import {afterAll, beforeAll, expect, test} from 'bun:test';
import {PGlite} from '@electric-sql/pglite';
import {drizzle} from 'drizzle-orm/pglite';
import {migrate} from 'drizzle-orm/pglite/migrator';
import {eq} from 'drizzle-orm';
import {drizzleAdapter} from '@better-auth/drizzle-adapter';
import * as schema from '@inelcom/db/schema';
import {createAccessStore} from '../src/access-store';
import {createPortalAuth, createPortalHandler} from '../src/portal';

const postgres = new PGlite();
const database = drizzle(postgres, {schema});
const administrator = 'admin@example.com';
const access = createAccessStore(database, administrator);
const codes = new Map<string, string>();
const auth = createPortalAuth({
	baseUrl: 'https://sai.example.com',
	secret: 'portal-test-secret-at-least-thirty-two-characters',
	database: drizzleAdapter(database, {provider: 'pg', schema}),
	access,
	async mailer(message) {
		const code = message.text.match(/\b[0-9]{6}\b/)?.[0];
		if (!code) {
			throw new Error('Email does not contain a sign-in code');
		}
		codes.set(message.to, code);
	}
});
const handler = createPortalHandler(auth, access);

beforeAll(async () => {
	await migrate(database, {
		migrationsFolder: new URL(
			'./drizzle',
			import.meta.resolve('@inelcom/db/package.json')
		).pathname
	});
});
afterAll(async () => {
	await postgres.close();
});

async function invite(
	email: string,
	overrides: {cancelledAt?: Date; expiresAt?: Date} = {}
) {
	await database.insert(schema.invitation).values({
		id: crypto.randomUUID(),
		email,
		createdAt: new Date(Date.now() - 60000),
		expiresAt: new Date(Date.now() + 60000),
		...overrides
	});
}
async function signIn(email: string) {
	await auth.api.sendVerificationOTP({body: {email, type: 'sign-in'}});
	const code = codes.get(email);
	if (!code) {
		throw new Error('No code delivered');
	}
	return auth.api.signInEmailOTP({body: {email, otp: code}, asResponse: true});
}

test('only the configured administrator bypasses the company-domain invitation requirement', async () => {
	expect(await access.canLogin(administrator)).toBe(true);
	expect(await access.canLogin('another@example.com')).toBe(false);
	const response = await signIn(administrator);
	expect(response.status).toBe(200);
	const [membership] = await database.select().from(schema.portalMembership);
	expect(membership?.role).toBe('admin');
	const [permission] = await database.select().from(schema.mcpPermission);
	expect(permission?.allowed).toBe(true);
});

test('uninvited, external, expired and cancelled invitations receive no sign-in email', async () => {
	await invite('external@example.com');
	await invite('expired@inelcom.es', {expiresAt: new Date(Date.now() - 1000)});
	await invite('cancelled@inelcom.es', {cancelledAt: new Date()});
	for (const email of [
		'uninvited@inelcom.es',
		'external@example.com',
		'expired@inelcom.es',
		'cancelled@inelcom.es',
		'user@other.inelcom.es'
	]) {
		await auth.api.sendVerificationOTP({body: {email, type: 'sign-in'}});
		expect(codes.has(email)).toBe(false);
		expect(await access.canLogin(email)).toBe(false);
	}
});

test('verified invitation acceptance creates membership, permission and audit once', async () => {
	const email = 'invited@csdmail.inelcom.es';
	await invite(email);
	const response = await signIn(email);
	expect(response.status).toBe(200);
	const [invitation] = await database
		.select()
		.from(schema.invitation)
		.where(eq(schema.invitation.email, email));
	expect(invitation?.acceptedAt).toBeInstanceOf(Date);
	const userId = invitation?.acceptedBy;
	if (!userId) {
		throw new Error('Invitation was not accepted');
	}
	expect((await access.membership(userId))?.role).toBe('member');
	const [permission] = await database
		.select()
		.from(schema.mcpPermission)
		.where(eq(schema.mcpPermission.userId, userId));
	expect(permission?.allowed).toBe(true);
	await database
		.update(schema.mcpPermission)
		.set({allowed: false, generation: 1})
		.where(eq(schema.mcpPermission.userId, userId));
	await signIn(email);
	const [after] = await database
		.select()
		.from(schema.mcpPermission)
		.where(eq(schema.mcpPermission.userId, userId));
	expect(after?.allowed).toBe(false);
	expect(after?.generation).toBe(1);
	const audits = await database
		.select()
		.from(schema.accessAudit)
		.where(eq(schema.accessAudit.subjectId, userId));
	expect(audits).toHaveLength(1);
});

test('cancelling an invitation after code delivery blocks sign-in', async () => {
	const email = 'cancel-after-send@inelcom.es';
	await invite(email);
	await auth.api.sendVerificationOTP({body: {email, type: 'sign-in'}});
	const code = codes.get(email);
	if (!code) {
		throw new Error('No sign-in code');
	}
	await database
		.update(schema.invitation)
		.set({cancelledAt: new Date()})
		.where(eq(schema.invitation.email, email));
	await expect(
		auth.api.signInEmailOTP({body: {email, otp: code}})
	).rejects.toThrow();
});

test('disabling membership immediately hides an existing portal session', async () => {
	const email = 'disable@inelcom.es';
	await invite(email);
	const response = await signIn(email);
	const cookie = response.headers.get('set-cookie');
	if (!cookie) {
		throw new Error('No session cookie');
	}
	const [user] = await database
		.select()
		.from(schema.user)
		.where(eq(schema.user.email, email));
	if (!user) {
		throw new Error('No user');
	}
	await database
		.update(schema.portalMembership)
		.set({status: 'disabled'})
		.where(eq(schema.portalMembership.userId, user.id));
	const result = await handler(
		new Request('https://sai.example.com/api/auth/get-session', {
			headers: {cookie}
		})
	);
	expect(await result.json()).toBeNull();
	expect(await access.canLogin(email)).toBe(false);
});

test('OTP values are hashed and unused account-management endpoints are unavailable', async () => {
	const email = 'hashed@inelcom.es';
	await invite(email);
	await auth.api.sendVerificationOTP({body: {email, type: 'sign-in'}});
	const code = codes.get(email);
	if (!code) {
		throw new Error('No code');
	}
	const verifications = await database.select().from(schema.verification);
	expect(verifications.some(value => value.value.includes(code))).toBe(false);
	const denied = await handler(
		new Request('https://sai.example.com/api/auth/sign-up/email', {
			method: 'POST'
		})
	);
	expect(denied.status).toBe(404);
});

test('code-send limits persist across auth instances', async () => {
	const email = 'rate-limited@inelcom.es';
	await invite(email);
	const secondAuth = createPortalAuth({
		baseUrl: 'https://sai.example.com',
		secret: 'portal-test-secret-at-least-thirty-two-characters',
		database: drizzleAdapter(database, {provider: 'pg', schema}),
		access,
		async mailer() {}
	});
	for (let attempt = 0; attempt < 4; attempt++) {
		const instance = attempt % 2 === 0 ? auth : secondAuth;
		const response = await instance.handler(
			new Request(
				'https://sai.example.com/api/auth/email-otp/send-verification-otp',
				{
					method: 'POST',
					headers: {
						'Content-Type': 'application/json',
						origin: 'https://sai.example.com',
						'x-forwarded-for': '192.0.2.42'
					},
					body: JSON.stringify({email, type: 'sign-in'})
				}
			)
		);
		expect(response.status).toBe(attempt < 3 ? 200 : 429);
	}
});

test('login requests accept the resolved local port and reject unrelated origins', async () => {
	const {resolvePortalOrigin} = await import('@inelcom/auth/portal');
	const localAuth = createPortalAuth({
		baseUrl: resolvePortalOrigin(
			'http://localhost:3000',
			'http://localhost:3001/api/auth/email-otp/send-verification-otp',
			true
		),
		secret: 'portal-test-secret-at-least-thirty-two-characters',
		database: drizzleAdapter(database, {provider: 'pg', schema}),
		access,
		async mailer() {
			throw new Error('Uninvited user must not receive email');
		}
	});
	for (const origin of ['http://localhost:3001', 'https://evil.example']) {
		const response = await localAuth.handler(
			new Request(
				'http://localhost:3001/api/auth/email-otp/send-verification-otp',
				{
					method: 'POST',
					headers: {
						'Content-Type': 'application/json',
						origin,
						cookie: 'better-auth.session_token=invalid-test-cookie',
						'x-forwarded-for': '192.0.2.99'
					},
					body: JSON.stringify({
						email: 'uninvited-origin@inelcom.es',
						type: 'sign-in'
					})
				}
			)
		);
		expect(response.status).toBe(
			origin === 'http://localhost:3001' ? 200 : 403
		);
	}
});
