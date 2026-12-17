import {sql} from 'drizzle-orm';
import {
	boolean,
	check,
	index,
	integer,
	pgTable,
	text,
	timestamp,
	uniqueIndex
} from 'drizzle-orm/pg-core';
import {oauthClient, user} from './better-auth';

export const portalMembership = pgTable(
	'portal_membership',
	{
		userId: text('user_id')
			.primaryKey()
			.references(() => user.id, {onDelete: 'cascade'}),
		role: text('role').$type<'member' | 'admin'>().notNull().default('member'),
		status: text('status')
			.$type<'active' | 'disabled'>()
			.notNull()
			.default('active'),
		createdAt: timestamp('created_at', {withTimezone: true})
			.notNull()
			.defaultNow(),
		updatedAt: timestamp('updated_at', {withTimezone: true})
			.notNull()
			.defaultNow()
	},
	table => [
		check('portal_membership_role', sql`${table.role} in ('member', 'admin')`),
		check(
			'portal_membership_status',
			sql`${table.status} in ('active', 'disabled')`
		),
		uniqueIndex('portal_membership_single_admin')
			.on(table.role)
			.where(sql`${table.role} = 'admin'`)
	]
);

export const invitation = pgTable(
	'invitation',
	{
		id: text('id').primaryKey(),
		email: text('email').notNull(),
		invitedBy: text('invited_by').references(() => user.id, {
			onDelete: 'set null'
		}),
		acceptedBy: text('accepted_by').references(() => user.id, {
			onDelete: 'restrict'
		}),
		expiresAt: timestamp('expires_at', {withTimezone: true}).notNull(),
		acceptedAt: timestamp('accepted_at', {withTimezone: true}),
		cancelledAt: timestamp('cancelled_at', {withTimezone: true}),
		createdAt: timestamp('created_at', {withTimezone: true})
			.notNull()
			.defaultNow()
	},
	table => [
		check(
			'invitation_normalized_email',
			sql`${table.email} = lower(btrim(${table.email}))`
		),
		check('invitation_expiry', sql`${table.expiresAt} > ${table.createdAt}`),
		check(
			'invitation_acceptance',
			sql`(${table.acceptedAt} is null) = (${table.acceptedBy} is null)`
		),
		check(
			'invitation_terminal_state',
			sql`${table.acceptedAt} is null or ${table.cancelledAt} is null`
		),
		uniqueIndex('invitation_pending_email')
			.on(table.email)
			.where(sql`${table.acceptedAt} is null and ${table.cancelledAt} is null`)
	]
);

export const mcpPermission = pgTable(
	'mcp_permission',
	{
		userId: text('user_id')
			.primaryKey()
			.references(() => portalMembership.userId, {onDelete: 'cascade'}),
		allowed: boolean('allowed').notNull().default(false),
		generation: integer('generation').notNull().default(0),
		updatedAt: timestamp('updated_at', {withTimezone: true})
			.notNull()
			.defaultNow()
	},
	table => [check('mcp_permission_generation', sql`${table.generation} >= 0`)]
);

// Tokens will identify this grant. Restoring permission cannot upgrade old grants.
export const mcpGrant = pgTable(
	'mcp_grant',
	{
		id: text('id').primaryKey(),
		userId: text('user_id')
			.notNull()
			.references(() => mcpPermission.userId, {onDelete: 'cascade'}),
		clientId: text('client_id')
			.notNull()
			.references(() => oauthClient.clientId, {onDelete: 'cascade'}),
		generation: integer('generation').notNull(),
		revokedAt: timestamp('revoked_at', {withTimezone: true}),
		createdAt: timestamp('created_at', {withTimezone: true})
			.notNull()
			.defaultNow()
	},
	table => [
		check('mcp_grant_generation', sql`${table.generation} >= 0`),
		index('mcp_grant_user_id').on(table.userId),
		index('mcp_grant_client_id').on(table.clientId)
	]
);

export const accessAudit = pgTable(
	'access_audit',
	{
		id: text('id').primaryKey(),
		actorId: text('actor_id').references(() => user.id, {onDelete: 'set null'}),
		subjectId: text('subject_id').references(() => user.id, {
			onDelete: 'set null'
		}),
		action: text('action')
			.$type<
				| 'invited'
				| 'invitation_cancelled'
				| 'invitation_accepted'
				| 'disabled'
				| 'mcp_revoked'
				| 'mcp_restored'
			>()
			.notNull(),
		createdAt: timestamp('created_at', {withTimezone: true})
			.notNull()
			.defaultNow()
	},
	table => [
		check(
			'access_audit_action',
			sql`${table.action} in ('invited', 'invitation_cancelled', 'invitation_accepted', 'disabled', 'mcp_revoked', 'mcp_restored')`
		),
		index('access_audit_subject_created').on(table.subjectId, table.createdAt)
	]
);
