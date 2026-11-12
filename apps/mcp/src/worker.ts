import {createMcpHandler} from 'agents/mcp/server';
import {
	authNotConfiguredResponse,
	isTestAuthConfigured,
	jsonResponse,
	testAuthChallenge,
	verifyTestAuth
} from './auth/test-auth';
import faviconIco from './assets/favicon.ico';
import type {WorkerEnv} from './env';
import {createServer} from './mcp/server';

const MCP_ROUTE = '/mcp';
const HEALTH_ROUTE = '/healthz';
const FAVICON_ROUTE = '/favicon.ico';
const ROOT_ROUTE = '/';
const FAVICON_MIME_TYPE = 'image/x-icon';
const FAVICON_CACHE_CONTROL = 'public, max-age=86400';

const ROOT_HTML = `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>SAI Knowledge MCP</title>
<link rel="icon" href="${FAVICON_ROUTE}" type="${FAVICON_MIME_TYPE}">
</head>
<body>
<h1>SAI Knowledge MCP</h1>
<p>Endpoint MCP: <code>${MCP_ROUTE}</code></p>
</body>
</html>`;

const mcpHandler = createMcpHandler(
	({requestInfo}) => {
		const iconUrl = requestInfo
			? new URL(FAVICON_ROUTE, requestInfo.url).href
			: undefined;
		return createServer(iconUrl);
	},
	{
		route: MCP_ROUTE,
		corsOptions: false
	}
);

export default {
	async fetch(request, env, ctx) {
		const url = new URL(request.url);

		if (url.pathname === HEALTH_ROUTE) {
			return jsonResponse({status: 'ok'});
		}

		if (url.pathname === FAVICON_ROUTE) {
			return new Response(faviconIco, {
				headers: {
					'Content-Type': FAVICON_MIME_TYPE,
					'Cache-Control': FAVICON_CACHE_CONTROL
				}
			});
		}

		if (url.pathname === ROOT_ROUTE) {
			return new Response(ROOT_HTML, {
				headers: {'Content-Type': 'text/html; charset=utf-8'}
			});
		}

		if (!isTestAuthConfigured(env)) {
			return authNotConfiguredResponse();
		}

		const auth = await verifyTestAuth(request, env);
		if (!auth.ok) {
			return testAuthChallenge();
		}

		if (url.pathname === MCP_ROUTE) {
			return mcpHandler(request, env, ctx);
		}

		return jsonResponse({error: 'not_found'}, 404);
	}
} satisfies ExportedHandler<WorkerEnv>;
