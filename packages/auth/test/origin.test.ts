import {expect, test} from 'bun:test';
import {resolvePortalOrigin} from '@inelcom/auth/portal';

test('local development follows the request port when Vite falls back from 3000 to 3001', () => {
	expect(
		resolvePortalOrigin(
			'http://localhost:3000',
			'http://localhost:3001/api/auth/sign-in/email-otp',
			true
		)
	).toBe('http://localhost:3001');
});

test('production always keeps its configured origin', () => {
	expect(
		resolvePortalOrigin(
			'https://sai.pauchiner.dev',
			'http://localhost:3001/login',
			false
		)
	).toBe('https://sai.pauchiner.dev');
	expect(
		resolvePortalOrigin(
			'http://localhost:3000',
			'http://localhost:3001/login',
			false
		)
	).toBe('http://localhost:3000');
});

test('development does not infer origins from other hosts or lookalike domains', () => {
	for (const request of [
		'https://evil.example/login',
		'http://localhost.evil.example:3001/login',
		'http://127.0.0.1:3001/login'
	]) {
		expect(resolvePortalOrigin('http://localhost:3000', request, true)).toBe(
			'http://localhost:3000'
		);
	}
	expect(
		resolvePortalOrigin(
			'https://sai.pauchiner.dev',
			'https://evil.example/login',
			true
		)
	).toBe('https://sai.pauchiner.dev');
});
