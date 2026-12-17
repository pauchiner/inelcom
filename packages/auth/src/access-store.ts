import {isCompanyEmail, companyEmailPredicate} from './policy';
import {sql} from 'drizzle-orm';
import type {SQL} from 'drizzle-orm';
import {z} from 'zod';

export type AccessExecutor = {
	execute: (query: SQL) => PromiseLike<{rows: unknown[]}>;
};

const membershipSchema = z.object({
	userId: z.string(),
	role: z.union([z.literal('admin'), z.literal('member')]),
	status: z.union([z.literal('active'), z.literal('disabled')])
});

export function createAccessStore(
	database: AccessExecutor,
	administratorEmail: string
) {
	const administrator = z
		.email()
		.parse(administratorEmail.trim().toLowerCase());
	function allowedEmail(email: string) {
		return email === administrator || isCompanyEmail(email);
	}
	async function canLogin(rawEmail: string) {
		const email = rawEmail.trim().toLowerCase();
		if (!allowedEmail(email)) {
			return false;
		}
		const result = await database.execute(sql`
			select 1 from "user" u join portal_membership m on m.user_id = u.id
			where u.email = ${email} and m.status = 'active'
			and (m.role <> 'admin' or u.email = ${administrator})
			union all
			select 1 where not exists (
				select 1 from "user" u join portal_membership m on m.user_id = u.id where u.email = ${email}
			) and (${email} = ${administrator} or exists (
				select 1 from invitation where email = ${email} and accepted_at is null
				and cancelled_at is null and expires_at > now()
			)) limit 1
		`);
		return result.rows.length > 0;
	}
	async function membership(userId: string) {
		const result = await database.execute(sql`
			select m.user_id as "userId", m.role, m.status from portal_membership m
			join "user" u on u.id = m.user_id where m.user_id = ${userId}
			and u.email_verified = true and m.status = 'active'
			and (u.email = ${administrator} or ${companyEmailPredicate(sql`u.email`)})
			and (m.role <> 'admin' or u.email = ${administrator})
		`);
		const first = result.rows[0];
		return first ? membershipSchema.parse(first) : null;
	}
	async function admitVerifiedUser(userId: string) {
		// A single PostgreSQL statement keeps invitation acceptance, membership,
		// permission and audit atomic even through the Neon HTTP driver.
		await database.execute(sql`
			with candidate_user as materialized (
				select id, email from "user" where id = ${userId} and email_verified = true
				and (email = ${administrator} or ${companyEmailPredicate(sql`email`)})
				for update
			), candidate_invitation as materialized (
				select i.id from invitation i join candidate_user u on u.email = i.email
				where i.accepted_at is null and i.cancelled_at is null and i.expires_at > now()
				for update of i
			), new_membership as (
				insert into portal_membership (user_id, role, status)
				select u.id, case when u.email = ${administrator} then 'admin' else 'member' end, 'active'
				from candidate_user u where u.email = ${administrator} or exists (select 1 from candidate_invitation)
				on conflict (user_id) do nothing returning user_id
			), accepted_invitation as (
				update invitation set accepted_at = now(), accepted_by = ${userId}
				where id in (select id from candidate_invitation)
				and exists (select 1 from new_membership) returning id
			), new_permission as (
				insert into mcp_permission (user_id, allowed) select user_id, true from new_membership
				returning user_id
			), audit as (
				insert into access_audit (id, actor_id, subject_id, action)
				select ${crypto.randomUUID()}, ${userId}, ${userId}, 'invitation_accepted'
				from accepted_invitation returning id
			) select user_id from new_permission
		`);
		return membership(userId);
	}
	return {canLogin, membership, admitVerifiedUser};
}
