import type {WorkerEnv} from '../env';

const AUTH_REALM = 'sai-knowledge';
const API_KEY_HEADER = 'x-api-key';
const BASIC_SCHEME = 'basic';

export type TestAuthResult =
	| {ok: true; user: string}
	| {ok: false; reason: 'missing' | 'invalid' | 'unconfigured'};

export function isTestAuthConfigured(env: WorkerEnv): boolean {
	return Boolean(env.TEST_AUTH_USER && env.TEST_AUTH_PASSWORD);
}

export async function verifyTestAuth(
	request: Request,
	env: WorkerEnv
): Promise<TestAuthResult> {
	if (!isTestAuthConfigured(env)) {
		return {ok: false, reason: 'unconfigured'};
	}

	const apiKey = request.headers.get(API_KEY_HEADER);
	const credentials = apiKey
		? parseApiKey(apiKey)
		: parseAuthorization(request.headers.get('authorization'));
	if (!credentials) {
		return {ok: false, reason: 'missing'};
	}

	const userMatches = await constantTimeEquals(
		credentials.user,
		env.TEST_AUTH_USER ?? ''
	);
	const passwordMatches = await constantTimeEquals(
		credentials.password,
		env.TEST_AUTH_PASSWORD ?? ''
	);

	if (!userMatches || !passwordMatches) {
		return {ok: false, reason: 'invalid'};
	}

	return {ok: true, user: credentials.user};
}

export function testAuthChallenge(): Response {
	return jsonResponse(
		{
			error: 'unauthorized',
			message:
				'Credenciales de prueba requeridas. Envía X-API-Key o Authorization: Basic.'
		},
		401,
		{'www-authenticate': `Basic realm="${AUTH_REALM}", charset="UTF-8"`}
	);
}

export function authNotConfiguredResponse(): Response {
	return jsonResponse(
		{
			error: 'auth_not_configured',
			message:
				'Define TEST_AUTH_USER y TEST_AUTH_PASSWORD como secretos del Worker.'
		},
		503
	);
}

export function jsonResponse(
	body: unknown,
	status = 200,
	headers: Record<string, string> = {}
): Response {
	return new Response(JSON.stringify(body), {
		status,
		headers: {
			'content-type': 'application/json; charset=utf-8',
			'cache-control': 'no-store',
			...headers
		}
	});
}

type BasicCredentials = {
	user: string;
	password: string;
};

function parseApiKey(header: string): BasicCredentials | undefined {
	const value = header.trim();
	const separator = value.indexOf(' ');
	if (
		separator !== -1 &&
		value.slice(0, separator).toLowerCase() === BASIC_SCHEME
	) {
		return decodeCredentials(value.slice(separator + 1).trim());
	}

	return decodeCredentials(value);
}

function parseAuthorization(
	header: string | null
): BasicCredentials | undefined {
	if (!header) {
		return undefined;
	}

	const separator = header.indexOf(' ');
	if (separator === -1) {
		return undefined;
	}

	const scheme = header.slice(0, separator).toLowerCase();
	if (scheme !== BASIC_SCHEME) {
		return undefined;
	}

	return decodeCredentials(header.slice(separator + 1).trim());
}

function decodeCredentials(encoded: string): BasicCredentials | undefined {
	if (encoded.length === 0) {
		return undefined;
	}

	const decoded = decodeBase64(encoded);
	if (!decoded) {
		return undefined;
	}

	const colon = decoded.indexOf(':');
	if (colon === -1) {
		return undefined;
	}

	return {
		user: decoded.slice(0, colon),
		password: decoded.slice(colon + 1)
	};
}

function decodeBase64(value: string): string | undefined {
	try {
		const binary = atob(value);
		const bytes = new Uint8Array(binary.length);
		for (let index = 0; index < binary.length; index += 1) {
			bytes[index] = binary.charCodeAt(index);
		}
		return new TextDecoder().decode(bytes);
	} catch {
		return undefined;
	}
}

async function constantTimeEquals(
	left: string,
	right: string
): Promise<boolean> {
	const encoder = new TextEncoder();
	const [leftHash, rightHash] = await Promise.all([
		crypto.subtle.digest('SHA-256', encoder.encode(left)),
		crypto.subtle.digest('SHA-256', encoder.encode(right))
	]);

	const leftBytes = new Uint8Array(leftHash);
	const rightBytes = new Uint8Array(rightHash);
	let difference = leftBytes.length ^ rightBytes.length;

	for (let index = 0; index < leftBytes.length; index += 1) {
		difference |= leftBytes[index] ^ (rightBytes[index] ?? 0);
	}

	return difference === 0;
}
