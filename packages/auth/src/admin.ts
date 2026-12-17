import {isCompanyEmail, companyEmailPredicate} from './policy';
import {sql} from 'drizzle-orm';
import type {SQL} from 'drizzle-orm';
import {z} from 'zod';
import type {Mailer} from '@inelcom/email';
import type {AccessExecutor, createAccessStore} from './access-store';
import type {createPortalAuth} from './portal';

export const invitationInput = z.object({
	email: z.email().transform(email => email.toLowerCase())
});
export const invitationIdInput = z.object({id: z.string().min(1).max(200)});
export const accessChangeInput = z.object({
	userId: z.string().min(1).max(200),
	action: z.union([
		z.literal('disable'),
		z.literal('revoke'),
		z.literal('restore')
	])
});
const invitationRow = z.object({
	id: z.string(),
	email: z.string(),
	status: z.string(),
	expiresAt: z.string(),
	createdAt: z.string()
});
const memberRow = z.object({
	userId: z.string(),
	email: z.string(),
	role: z.string(),
	status: z.string(),
	allowed: z.boolean(),
	generation: z.number()
});
const auditRow = z.object({
	id: z.string(),
	action: z.string(),
	actor: z.string().nullable(),
	subject: z.string().nullable(),
	createdAt: z.string()
});

type AdminOptions = {
	database: AccessExecutor;
	auth: ReturnType<typeof createPortalAuth>;
	access: ReturnType<typeof createAccessStore>;
	mailer: Mailer;
	baseUrl: string;
	resource: string;
};

export function createAdminService(options: AdminOptions) {
	const loginUrl = new URL('/login', options.baseUrl).href;
	async function execute(query: SQL) {
		try {
			return await options.database.execute(query);
		} catch {
			throw new Error(
				'No se ha podido completar la operación en la base de datos.'
			);
		}
	}
	async function requireAdministrator(headers: Headers) {
		const session = await options.auth.api.getSession({headers});
		const membership = session
			? await options.access.membership(session.user.id)
			: null;
		if (membership?.role !== 'admin') {
			throw new Error('Se requiere una sesión de administrador activa.');
		}
		return membership.userId;
	}
	function guard(actor: string) {
		return sql`select m.user_id from portal_membership m join "user" u on u.id = m.user_id
			where m.user_id = ${actor} and m.role = 'admin' and m.status = 'active' and u.email_verified = true`;
	}
	async function snapshot(headers: Headers) {
		const actor = await requireAdministrator(headers);
		const invitations = await execute(sql`
			select id, email, expires_at::text as "expiresAt", created_at::text as "createdAt",
			case when accepted_at is not null then 'accepted' when cancelled_at is not null then 'cancelled'
			when expires_at <= now() then 'expired' else 'pending' end as status
			from invitation where exists (${guard(actor)}) order by created_at desc, id desc limit 200
		`);
		const members = await execute(sql`
			select m.user_id as "userId", u.email, m.role, m.status, coalesce(p.allowed, false) as allowed,
			coalesce(p.generation, 0) as generation from portal_membership m join "user" u on u.id = m.user_id
			left join mcp_permission p on p.user_id = m.user_id where exists (${guard(actor)}) order by u.email limit 200
		`);
		const audit = await execute(sql`
			select a.id, a.action, actor.email as actor, subject.email as subject, a.created_at::text as "createdAt"
			from access_audit a left join "user" actor on actor.id = a.actor_id
			left join "user" subject on subject.id = a.subject_id where exists (${guard(actor)})
			order by a.created_at desc, a.id desc limit 50
		`);
		return {
			invitations: z.array(invitationRow).parse(invitations.rows),
			members: z.array(memberRow).parse(members.rows),
			audit: z.array(auditRow).parse(audit.rows)
		};
	}
	async function deliver(email: string) {
		try {
			await options.mailer({
				to: email,
				subject: 'Invitación al portal SAI',
				text: `Tienes una invitación para acceder al portal SAI y a su base de conocimiento MCP.\n\nAccede con este correo en ${loginUrl}\n\nLa invitación caduca en 7 días. Al iniciar sesión recibirás un código de verificación.\nSi no esperabas esta invitación, puedes ignorarla.`
			});
			return {delivered: true};
		} catch {
			return {delivered: false};
		}
	}
	async function invite(
		headers: Headers,
		input: z.input<typeof invitationInput>
	) {
		const actor = await requireAdministrator(headers);
		const {email} = invitationInput.parse(input);
		if (!isCompanyEmail(email)) {
			throw new Error('Utiliza un correo de inelcom.es o csdmail.inelcom.es.');
		}
		const result = await execute(sql`
			with actor as (${guard(actor)}), created as (
				insert into invitation (id, email, invited_by, expires_at)
				select ${crypto.randomUUID()}, ${email}, ${actor}, now() + interval '7 days'
				where exists (select 1 from actor) and not exists (
					select 1 from "user" u join portal_membership m on m.user_id = u.id where u.email = ${email}
				) on conflict do nothing returning id
			), audit as (
				insert into access_audit (id, actor_id, action)
				select ${crypto.randomUUID()}, ${actor}, 'invited' from created returning id
			) select id from created
		`);
		if (!result.rows.length) {
			throw new Error(
				'El usuario ya es miembro o tiene una invitación pendiente. Reenvía o cancela la invitación existente.'
			);
		}
		return deliver(email);
	}
	async function resend(
		headers: Headers,
		input: z.input<typeof invitationIdInput>
	) {
		const actor = await requireAdministrator(headers);
		const {id} = invitationIdInput.parse(input);
		const result = await execute(sql`
			with changed as (
				update invitation set expires_at = now() + interval '7 days'
				where id = ${id} and accepted_at is null and cancelled_at is null and exists (${guard(actor)})
				and ${companyEmailPredicate(sql`email`)} returning email
			), audit as (
				insert into access_audit (id, actor_id, action)
				select ${crypto.randomUUID()}, ${actor}, 'invited' from changed returning id
			) select email from changed
		`);
		const row = z.object({email: z.string()}).optional().parse(result.rows[0]);
		if (!row) {
			throw new Error('La invitación no está disponible para reenviar.');
		}
		return deliver(row.email);
	}
	async function cancel(
		headers: Headers,
		input: z.input<typeof invitationIdInput>
	) {
		const actor = await requireAdministrator(headers);
		const {id} = invitationIdInput.parse(input);
		const result = await execute(sql`
			with changed as (
				update invitation set cancelled_at = now() where id = ${id} and accepted_at is null
				and cancelled_at is null and exists (${guard(actor)}) returning id
			), audit as (
				insert into access_audit (id, actor_id, action)
				select ${crypto.randomUUID()}, ${actor}, 'invitation_cancelled' from changed returning id
			) select id from changed
		`);
		if (!result.rows.length) {
			throw new Error('La invitación ya no se puede cancelar.');
		}
	}
	async function changeAccess(
		headers: Headers,
		input: z.input<typeof accessChangeInput>
	) {
		const actor = await requireAdministrator(headers);
		const {userId, action} = accessChangeInput.parse(input);
		if (userId === actor) {
			throw new Error('No puedes modificar tu propio acceso.');
		}
		const auditAction =
			action === 'disable'
				? 'disabled'
				: action === 'revoke'
					? 'mcp_revoked'
					: 'mcp_restored';
		const result = await execute(sql`
			with target as materialized (
				select m.user_id from portal_membership m
				left join mcp_permission p on p.user_id = m.user_id
				where m.user_id = ${userId} and m.role = 'member' and m.status = 'active' and exists (${guard(actor)})
				and (${action} = 'disable' or coalesce(p.allowed, false) <> ${action === 'restore'}) for update of m
			), permission as (
				insert into mcp_permission (user_id, allowed, generation, updated_at)
				select user_id, ${action === 'restore'}, 1, now() from target
				on conflict (user_id) do update set allowed = excluded.allowed,
				generation = mcp_permission.generation + 1, updated_at = now()
				returning user_id
			), membership as (
				update portal_membership set status = 'disabled', updated_at = now()
				where user_id in (select user_id from target) and ${action} = 'disable' returning user_id
			), grants as (
				update mcp_grant set revoked_at = now() where user_id in (select user_id from target)
				and revoked_at is null and ${action} <> 'restore' returning id
			), refresh as (
				update oauth_refresh_token set revoked = now() where user_id in (select user_id from target)
				and ${action} <> 'restore' and (resources @> array[${options.resource}]::text[] or scopes @> array['mcp:read']::text[]) returning id
			), tokens as (
				update oauth_access_token set revoked = now() where user_id in (select user_id from target)
				and ${action} <> 'restore' and (resources @> array[${options.resource}]::text[] or scopes @> array['mcp:read']::text[]) returning id
			), consents as (
				delete from oauth_consent where user_id in (select user_id from target)
				and ${action} <> 'restore' and (resources @> array[${options.resource}]::text[] or scopes @> array['mcp:read']::text[]) returning id
			), sessions as (
				update session set expires_at = now() where user_id in (select user_id from target) and ${action} = 'disable' returning id
			), audit as (
				insert into access_audit (id, actor_id, subject_id, action)
				select ${crypto.randomUUID()}, ${actor}, user_id, ${auditAction} from permission returning id
			) select user_id from permission
		`);
		if (!result.rows.length) {
			throw new Error(
				'No se puede aplicar este cambio al miembro seleccionado.'
			);
		}
	}
	return {snapshot, invite, resend, cancel, changeAccess};
}
