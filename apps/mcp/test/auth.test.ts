import {describe, expect, test} from 'bun:test';
import {
	isTestAuthConfigured,
	testAuthChallenge,
	verifyTestAuth
} from '../src/auth/test-auth';
import type {WorkerEnv} from '../src/env';

const env: WorkerEnv = {
	TEST_AUTH_USER: 'dev',
	TEST_AUTH_PASSWORD: 'change-me'
};

function requestWith(headers: Record<string, string>): Request {
	return new Request('https://example.com/mcp', {headers});
}

function token(user: string, password: string): string {
	return btoa(`${user}:${password}`);
}

describe('verifyTestAuth', () => {
	test('acepta X-API-Key con el token base64', async () => {
		const result = await verifyTestAuth(
			requestWith({'x-api-key': token('dev', 'change-me')}),
			env
		);

		expect(result).toEqual({ok: true, user: 'dev'});
	});

	test('acepta X-API-Key con el prefijo Basic', async () => {
		const result = await verifyTestAuth(
			requestWith({'x-api-key': `Basic ${token('dev', 'change-me')}`}),
			env
		);

		expect(result).toEqual({ok: true, user: 'dev'});
	});

	test('acepta contraseñas con dos puntos', async () => {
		const result = await verifyTestAuth(
			requestWith({'x-api-key': token('dev', 'change:me')}),
			{...env, TEST_AUTH_PASSWORD: 'change:me'}
		);

		expect(result.ok).toBe(true);
	});

	test('rechaza una contraseña incorrecta', async () => {
		const result = await verifyTestAuth(
			requestWith({'x-api-key': token('dev', 'incorrecta')}),
			env
		);

		expect(result).toEqual({ok: false, reason: 'invalid'});
	});

	test('rechaza un usuario incorrecto', async () => {
		const result = await verifyTestAuth(
			requestWith({'x-api-key': token('otro', 'change-me')}),
			env
		);

		expect(result).toEqual({ok: false, reason: 'invalid'});
	});

	test('prioriza X-API-Key sobre Authorization', async () => {
		const result = await verifyTestAuth(
			requestWith({
				'x-api-key': token('dev', 'incorrecta'),
				authorization: `Basic ${token('dev', 'change-me')}`
			}),
			env
		);

		expect(result).toEqual({ok: false, reason: 'invalid'});
	});

	test('mantiene Authorization: Basic como alternativa', async () => {
		const result = await verifyTestAuth(
			requestWith({authorization: `Basic ${token('dev', 'change-me')}`}),
			env
		);

		expect(result).toEqual({ok: true, user: 'dev'});
	});

	test('rechaza cabeceras ausentes', async () => {
		const result = await verifyTestAuth(
			new Request('https://example.com/mcp'),
			env
		);

		expect(result).toEqual({ok: false, reason: 'missing'});
	});

	test('rechaza esquemas que no son Basic en Authorization', async () => {
		const result = await verifyTestAuth(
			requestWith({authorization: 'Bearer token'}),
			env
		);

		expect(result).toEqual({ok: false, reason: 'missing'});
	});

	test('rechaza base64 mal formado en X-API-Key', async () => {
		const result = await verifyTestAuth(
			requestWith({'x-api-key': 'no-es-base64'}),
			env
		);

		expect(result).toEqual({ok: false, reason: 'missing'});
	});

	test('rechaza base64 mal formado en Authorization', async () => {
		const result = await verifyTestAuth(
			requestWith({authorization: 'Basic no-es-base64'}),
			env
		);

		expect(result).toEqual({ok: false, reason: 'missing'});
	});

	test('rechaza credenciales sin separador de usuario y contraseña', async () => {
		const result = await verifyTestAuth(
			requestWith({'x-api-key': btoa('sin-dos-puntos')}),
			env
		);

		expect(result).toEqual({ok: false, reason: 'missing'});
	});

	test('falla cerrado si no hay configuración', async () => {
		const result = await verifyTestAuth(
			requestWith({'x-api-key': token('dev', 'change-me')}),
			{}
		);

		expect(result).toEqual({ok: false, reason: 'unconfigured'});
	});
});

describe('isTestAuthConfigured', () => {
	test('exige usuario y contraseña', () => {
		expect(isTestAuthConfigured(env)).toBe(true);
		expect(isTestAuthConfigured({TEST_AUTH_USER: 'dev'})).toBe(false);
		expect(isTestAuthConfigured({TEST_AUTH_PASSWORD: 'change-me'})).toBe(false);
		expect(isTestAuthConfigured({})).toBe(false);
	});
});

describe('testAuthChallenge', () => {
	test('devuelve 401 con WWW-Authenticate', async () => {
		const response = testAuthChallenge();

		expect(response.status).toBe(401);
		expect(response.headers.get('www-authenticate')).toContain('Basic');
		expect(response.headers.get('cache-control')).toBe('no-store');
		expect(await response.text()).toContain('X-API-Key');
	});
});
