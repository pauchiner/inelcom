import {expect, test} from 'bun:test';
import {
	exceedsRequestLimit,
	isCanonicalResourceRequest
} from '../src/worker-policy';

test('canonical resource checks reject workers.dev aliases', () => {
	expect(
		isCanonicalResourceRequest(
			'https://mcp.example.com/mcp',
			'https://mcp.example.com/mcp'
		)
	).toBe(true);
	expect(
		isCanonicalResourceRequest(
			'https://alias.workers.dev/mcp',
			'https://mcp.example.com/mcp'
		)
	).toBe(false);
});

test('request size checks reject only valid oversized lengths', () => {
	expect(exceedsRequestLimit(String(128 * 1024 + 1), 128 * 1024)).toBe(true);
	expect(exceedsRequestLimit(String(128 * 1024), 128 * 1024)).toBe(false);
	expect(exceedsRequestLimit('unknown', 128 * 1024)).toBe(false);
});

test('local MCP requests use the configured loopback origin and port', () => {
	const resource = 'http://localhost:8787/mcp';
	expect(isCanonicalResourceRequest(resource, resource)).toBe(true);
	expect(
		isCanonicalResourceRequest(
			'http://localhost:8787/.well-known/oauth-protected-resource/mcp',
			resource
		)
	).toBe(true);
	expect(
		isCanonicalResourceRequest('https://mcp.sai.pauchiner.dev/mcp', resource)
	).toBe(false);
	expect(
		isCanonicalResourceRequest('http://localhost:8788/mcp', resource)
	).toBe(false);
});
