/// <reference types="@cloudflare/workers-types" />
/// <reference path="./assets.d.ts" />

import {createMcpHandler} from 'agents/mcp/server';
import {createMcpProtection} from '@inelcom/auth/mcp';
import type {McpRequestContext} from '@inelcom/auth/mcp';
import {createMcpDatabase} from '@inelcom/db/mcp';
import {z} from 'zod';
import faviconIco from './assets/favicon.ico';
import type {WorkerEnv} from './env';
import {createServer} from './mcp/server';
import {exceedsRequestLimit, isCanonicalResourceRequest} from './worker-policy';

function jsonResponse(body: unknown, status = 200) {
	return Response.json(body, {status, headers: {'Cache-Control': 'no-store'}});
}

const MCP_ROUTE = '/mcp';
const HEALTH_ROUTE = '/healthz';
const FAVICON_ROUTE = '/favicon.ico';
const ROOT_ROUTE = '/';
const FAVICON_MIME_TYPE = 'image/x-icon';
const FAVICON_CACHE_CONTROL = 'public, max-age=86400';
const MAX_REQUEST_BYTES = 128 * 1024;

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

const settingsSchema = z.object({
	MCP_DATABASE_URL: z.url(),
	AUTH_ISSUER: z.url(),
	MCP_RESOURCE: z.url()
});
let cached:
	| {
			settings: z.infer<typeof settingsSchema>;
			protection: ReturnType<typeof createMcpProtection>;
	  }
	| undefined;

function mcpHandler(
	request: Request,
	env: WorkerEnv,
	ctx: ExecutionContext,
	context: McpRequestContext
) {
	const handler = createMcpHandler(
		() =>
			createServer(
				new URL(FAVICON_ROUTE, request.url).href,
				context.profile,
				context.scopes
			),
		{route: MCP_ROUTE, corsOptions: false}
	);
	return handler(request, env, ctx);
}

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

		const metadataRoute =
			url.pathname === '/.well-known/oauth-protected-resource' ||
			url.pathname === '/.well-known/oauth-protected-resource/mcp';
		if (url.pathname !== MCP_ROUTE && !metadataRoute) {
			return jsonResponse({error: 'not_found'}, 404);
		}
		const parsed = settingsSchema.safeParse(env);
		if (!parsed.success) {
			return jsonResponse({error: 'oauth_not_configured'}, 503);
		}
		const settings = parsed.data;
		if (!isCanonicalResourceRequest(request.url, settings.MCP_RESOURCE)) {
			return jsonResponse({error: 'canonical_host_required'}, 421);
		}
		const contentLength = request.headers.get('content-length');
		if (exceedsRequestLimit(contentLength, MAX_REQUEST_BYTES)) {
			return jsonResponse({error: 'request_too_large'}, 413);
		}
		if (
			!cached ||
			cached.settings.MCP_DATABASE_URL !== settings.MCP_DATABASE_URL ||
			cached.settings.AUTH_ISSUER !== settings.AUTH_ISSUER ||
			cached.settings.MCP_RESOURCE !== settings.MCP_RESOURCE
		) {
			cached = {
				settings,
				protection: createMcpProtection({
					database: createMcpDatabase(settings.MCP_DATABASE_URL),
					issuer: settings.AUTH_ISSUER,
					resource: settings.MCP_RESOURCE
				})
			};
		}
		if (metadataRoute) {
			if (request.method !== 'GET' && request.method !== 'HEAD') {
				return new Response(null, {status: 405, headers: {Allow: 'GET, HEAD'}});
			}
			const response = cached.protection.metadata();
			return request.method === 'HEAD'
				? new Response(null, {headers: response.headers})
				: response;
		}
		return cached.protection.protect(request, context =>
			mcpHandler(request, env, ctx, context)
		);
	}
} satisfies ExportedHandler<WorkerEnv>;
