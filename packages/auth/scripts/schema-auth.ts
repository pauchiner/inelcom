import {memoryAdapter} from 'better-auth/adapters/memory';
import {createSchemaAuth} from '../src/schema-auth-fixture';

// Schema generation only: no connection, emails, or deployable auth service.
export const auth = createSchemaAuth({
	baseUrl: 'https://sai.pauchiner.dev',
	resource: 'https://mcp.sai.pauchiner.dev/mcp',
	secret: 'schema-generation-only-not-a-deployment-secret',
	database: memoryAdapter({oauthResource: []}),
	async sendCode() {
		throw new Error('Email delivery is unavailable during schema generation');
	}
});
