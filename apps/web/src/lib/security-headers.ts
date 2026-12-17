const BASE_SECURITY_HEADERS = {
	'Content-Security-Policy':
		"default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; font-src 'self' data:",
	'X-Content-Type-Options': 'nosniff',
	'X-Frame-Options': 'DENY',
	'Referrer-Policy': 'no-referrer',
	'Permissions-Policy': 'camera=(), geolocation=(), microphone=()'
};

export function securityHeaders(cacheControl?: string) {
	return {
		...BASE_SECURITY_HEADERS,
		...(import.meta.env.PROD
			? {'Strict-Transport-Security': 'max-age=31536000; includeSubDomains'}
			: {}),
		...(cacheControl ? {'Cache-Control': cacheControl} : {})
	};
}

export function withSecurityHeaders(
	response: Response,
	cacheControl?: string
): Response {
	const headers = new Headers(response.headers);
	for (const [name, value] of Object.entries(securityHeaders(cacheControl))) {
		headers.set(name, value);
	}
	return new Response(response.body, {
		status: response.status,
		statusText: response.statusText,
		headers
	});
}
