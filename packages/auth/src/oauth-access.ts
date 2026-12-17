import {sql} from 'drizzle-orm';
import {z} from 'zod';
import {APIError} from 'better-auth/api';
import type {AccessExecutor, createAccessStore} from './access-store';

const generationRow = z.object({generation: z.number().int().nonnegative()});

export function createOAuthAccess(
	database: AccessExecutor,
	access: ReturnType<typeof createAccessStore>
) {
	async function generation(userId: string) {
		if (!(await access.membership(userId))) {
			throw new APIError('FORBIDDEN', {error: 'access_denied'});
		}
		const result = await database.execute(
			sql`select generation from mcp_permission where user_id = ${userId} and allowed = true`
		);
		const row = generationRow.optional().parse(result.rows[0]);
		if (!row) {
			throw new APIError('FORBIDDEN', {error: 'access_denied'});
		}
		return row.generation;
	}
	async function reference(userId: string) {
		return `${userId}:${await generation(userId)}`;
	}
	async function claims(
		userId: string,
		clientId: string,
		referenceId: string | undefined
	) {
		const current = await generation(userId);
		if (referenceId !== `${userId}:${current}`) {
			throw new APIError('BAD_REQUEST', {error: 'invalid_grant'});
		}
		const digest = await crypto.subtle.digest(
			'SHA-256',
			new TextEncoder().encode(JSON.stringify([userId, clientId, current]))
		);
		const grantId = Array.from(new Uint8Array(digest), byte =>
			byte.toString(16).padStart(2, '0')
		).join('');
		await database.execute(sql`
			insert into mcp_grant (id, user_id, client_id, generation)
			select ${grantId}, p.user_id, ${clientId}, p.generation from mcp_permission p
			join portal_membership m on m.user_id = p.user_id where p.user_id = ${userId}
			and p.allowed = true and p.generation = ${current} and m.status = 'active'
			on conflict (id) do nothing
		`);
		const result = await database.execute(sql`
			select g.id from mcp_grant g join mcp_permission p on p.user_id = g.user_id
			join portal_membership m on m.user_id = g.user_id where g.id = ${grantId}
			and g.revoked_at is null and p.allowed = true and m.status = 'active'
			and p.generation = g.generation and g.generation = ${current}
		`);
		if (!result.rows.length) {
			throw new APIError('BAD_REQUEST', {error: 'invalid_grant'});
		}
		return {
			sai_user_id: userId,
			sai_grant_id: grantId,
			sai_generation: current
		};
	}
	return {generation, reference, claims};
}
