import {createMcpHandler} from 'agents/mcp/server';
import {
	authNotConfiguredResponse,
	isTestAuthConfigured,
	jsonResponse,
	testAuthChallenge,
	verifyTestAuth
} from './auth/test-auth';
import type {WorkerEnv} from './env';
import {createServer} from './mcp/server';

const MCP_ROUTE = '/mcp';
const HEALTH_ROUTE = '/healthz';

const mcpHandler = createMcpHandler(() => createServer(), {
	route: MCP_ROUTE,
	corsOptions: false
});

export default {
	async fetch(request, env, ctx) {
		const url = new URL(request.url);

		if (url.pathname === HEALTH_ROUTE) {
			return jsonResponse({status: 'ok'});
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
