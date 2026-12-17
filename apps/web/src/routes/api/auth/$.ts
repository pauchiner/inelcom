import {createFileRoute} from '@tanstack/react-router';
import {getPortalBackend} from '@/lib/auth/backend.server';
import {withSecurityHeaders} from '@/lib/security-headers';

async function handleAuth({request}: {request: Request}) {
	try {
		return withSecurityHeaders(
			await getPortalBackend().handler(request),
			'no-store'
		);
	} catch {
		return withSecurityHeaders(
			Response.json(
				{error: 'Authentication is temporarily unavailable'},
				{
					status: 503,
					headers: {'Cache-Control': 'no-store'}
				}
			),
			'no-store'
		);
	}
}

export const Route = createFileRoute('/api/auth/$')({
	server: {handlers: {GET: handleAuth, POST: handleAuth}}
});
