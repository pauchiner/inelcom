import {z} from 'zod';

export const KNOWLEDGE_TYPES = [
	'hardware',
	'software',
	'network',
	'service',
	'procedure',
	'school',
	'glossary',
	'policy',
	'project'
] as const;

export const KNOWLEDGE_STATUSES = ['draft', 'active', 'deprecated'] as const;

export const HARDWARE_FORM_FACTORS = [
	'desktop',
	'laptop',
	'server',
	'switch',
	'other'
] as const;

export const VISIBILITIES = ['internal', 'restricted'] as const;

const isoDateSchema = z.preprocess(
	value => {
		if (value instanceof Date) {
			return value.toISOString().slice(0, 10);
		}
		return value;
	},
	z
		.string()
		.regex(/^\d{4}-\d{2}-\d{2}$/)
		.refine(value => {
			const date = new Date(`${value}T00:00:00Z`);
			return (
				!Number.isNaN(date.getTime()) &&
				date.toISOString().slice(0, 10) === value
			);
		}, 'Expected a valid ISO date (YYYY-MM-DD)')
);

const slugSchema = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const tagSchema = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

export const knowledgeFrontmatterSchema = z.object({
	id: slugSchema,
	title: z.string().min(1).max(120),
	type: z.enum(KNOWLEDGE_TYPES),
	status: z.enum(KNOWLEDGE_STATUSES).default('active'),
	summary: z.string().min(10).max(500),
	aliases: z.array(z.string().min(1).max(120)).default([]),
	tags: z.array(tagSchema).default([]),
	updated: isoDateSchema,
	review_by: isoDateSchema.optional(),
	owner: z.string().min(1).max(120),
	related: z.array(slugSchema).default([]),
	references: z
		.array(
			z.object({
				title: z.string().min(1).max(200),
				url: z.url()
			})
		)
		.default([]),
	superseded_by: slugSchema.optional(),
	visibility: z.enum(VISIBILITIES).default('internal'),
	family: z.string().min(1).max(40).optional(),
	form_factor: z.enum(HARDWARE_FORM_FACTORS).optional(),
	vendor: z.string().min(1).max(80).optional()
});

export type KnowledgeFrontmatter = z.infer<typeof knowledgeFrontmatterSchema>;
export type KnowledgeType = (typeof KNOWLEDGE_TYPES)[number];
export type KnowledgeStatus = (typeof KNOWLEDGE_STATUSES)[number];
export type HardwareFormFactor = (typeof HARDWARE_FORM_FACTORS)[number];

export const knowledgeEntrySchema = z.object({
	id: slugSchema,
	title: z.string().min(1),
	type: z.enum(KNOWLEDGE_TYPES),
	status: z.enum(KNOWLEDGE_STATUSES),
	summary: z.string().min(1),
	aliases: z.array(z.string()),
	tags: z.array(tagSchema),
	updated: isoDateSchema,
	reviewBy: isoDateSchema.optional(),
	owner: z.string().min(1),
	related: z.array(slugSchema),
	relatedBy: z.array(slugSchema),
	references: z.array(
		z.object({
			title: z.string().min(1),
			url: z.url()
		})
	),
	supersededBy: slugSchema.optional(),
	visibility: z.enum(VISIBILITIES),
	family: z.string().optional(),
	formFactor: z.enum(HARDWARE_FORM_FACTORS).optional(),
	vendor: z.string().optional(),
	body: z.string().min(1),
	source: z.string().min(1),
	stale: z.boolean(),
	deprecated: z.boolean(),
	url: z.string().min(1)
});

export type KnowledgeEntry = z.infer<typeof knowledgeEntrySchema>;

export const knowledgeBundleSchema = z.object({
	version: z.string().min(1),
	generatedAt: z.string().min(1),
	entries: z.array(knowledgeEntrySchema)
});

export type KnowledgeBundle = z.infer<typeof knowledgeBundleSchema>;
