import {createFileRoute} from '@tanstack/react-router';
import {getPortalBackend} from '@/lib/auth/backend.server';
import {withSecurityHeaders} from '@/lib/security-headers';

export const Route = createFileRoute(
	'/.well-known/oauth-authorization-server/api/auth'
)({
	server: {
		handlers: {
			GET: async ({request}) => {
				try {
					return withSecurityHeaders(await getPortalBackend().handler(request));
				} catch {
					return withSecurityHeaders(
						Response.json({error: 'temporarily_unavailable'}, {status: 503})
					);
				}
			}
		}
	}
});
