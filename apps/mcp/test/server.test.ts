import {expect, test} from 'bun:test';
import {createMcpHandler} from 'agents/mcp/server';
import {z} from 'zod';
import {createServer} from '../src/mcp/server';

async function rpc(
	profile: {id: string; name: string; email: string},
	method: string,
	parameters: Record<string, unknown> = {},
	scopes: readonly string[] = ['mcp:read', 'profile', 'email']
) {
	const handler = createMcpHandler(
		() => createServer(undefined, profile, scopes),
		{
			route: '/mcp'
		}
	);
	const request = new Request('https://mcp.example.com/mcp', {
		method: 'POST',
		headers: {
			'Content-Type': 'application/json',
			Accept: 'application/json, text/event-stream',
			'MCP-Protocol-Version': '2025-11-25'
		},
		body: JSON.stringify({jsonrpc: '2.0', id: 1, method, params: parameters})
	});
	const response = await handler(
		request,
		{},
		{waitUntil() {}, passThroughOnException() {}, props: {}}
	);
	if (!response.ok) {
		throw new Error(await response.text());
	}
	if (response.headers.get('content-type')?.includes('text/event-stream')) {
		const event = (await response.text())
			.split('\n')
			.find(line => line.startsWith('data: '));
		if (!event) {
			throw new Error('No MCP result event');
		}
		return new Response(event.slice(6), {
			headers: {'Content-Type': 'application/json'}
		});
	}
	return response;
}

test('all advertised tools require read-only OAuth, including the profile tool', async () => {
	const response = await rpc(
		{id: 'one', name: 'One', email: 'one@inelcom.es'},
		'tools/list'
	);
	expect(response.status).toBe(200);
	const data = z
		.object({
			result: z.object({
				tools: z.array(
					z.object({
						name: z.string(),
						_meta: z.record(z.string(), z.unknown()),
						annotations: z.object({readOnlyHint: z.boolean()})
					})
				)
			})
		})
		.parse(await response.json());
	expect(data.result.tools.map(tool => tool.name)).toContain('get_profile');
	for (const tool of data.result.tools) {
		expect(tool.annotations.readOnlyHint).toBe(true);
		expect(tool._meta.securitySchemes).toEqual([
			{
				type: 'oauth2',
				scopes:
					tool.name === 'get_profile'
						? ['mcp:read', 'profile', 'email']
						: ['mcp:read']
			}
		]);
	}
});

test('profile responses stay scoped to each request account', async () => {
	for (const id of ['one', 'two']) {
		const response = await rpc(
			{id, name: id, email: `${id}@inelcom.es`},
			'tools/call',
			{name: 'get_profile', arguments: {}}
		);
		const data = z
			.object({
				result: z.object({structuredContent: z.object({id: z.string()})})
			})
			.parse(await response.json());
		expect(data.result.structuredContent.id).toBe(id);
	}
});

test('profile tool is unavailable without both profile and email scopes', async () => {
	for (const scopes of [
		['mcp:read'],
		['mcp:read', 'profile'],
		['mcp:read', 'email']
	]) {
		const response = await rpc(
			{id: 'one', name: 'One', email: 'one@inelcom.es'},
			'tools/list',
			{},
			scopes
		);
		const data = z
			.object({
				result: z.object({tools: z.array(z.object({name: z.string()}))})
			})
			.parse(await response.json());
		expect(data.result.tools.map(tool => tool.name)).not.toContain(
			'get_profile'
		);
	}
});
