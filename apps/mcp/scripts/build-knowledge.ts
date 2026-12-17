import {createHash} from 'node:crypto';
import {mkdir, readFile, readdir, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import matter from 'gray-matter';
import type MiniSearch from 'minisearch';
import {normalizeTerm} from '../src/core/normalize';
import {createSearchIndex} from '../src/core/search';
import {
	knowledgeBundleSchema,
	knowledgeEntrySchema,
	knowledgeFrontmatterSchema,
	type KnowledgeBundle,
	type KnowledgeEntry,
	type KnowledgeFrontmatter
} from '../src/core/schema';
import type {KnowledgeSearchDocument} from '../src/core/types';

const appRoot = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const knowledgeRoot = path.join(appRoot, 'knowledge');
const generatedRoot = path.join(appRoot, 'src', 'generated');

const WIKI_LINK_PATTERN = /\[\[([a-z0-9-]+)(?:\|([^\]]+))?\]\]/g;
const MAX_ENTRY_BYTES = 20_000;

const SECRET_PATTERNS = [
	/password\s*[:=]\s*\S+/i,
	/api[_-]?key\s*[:=]\s*\S+/i,
	/BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY/,
	/Bearer\s+[A-Za-z0-9._-]{20,}/
];

export type BuildKnowledgeOptions = {
	includeDrafts?: boolean;
};

export type BuildManifest = {
	version: string;
	entryCount: number;
	types: Record<string, number>;
	tags: Record<string, number>;
};

export type BuildKnowledgeResult = {
	bundle: KnowledgeBundle;
	index: MiniSearch<KnowledgeSearchDocument>;
	manifest: BuildManifest;
	warnings: string[];
};

type ParsedFile = {
	frontmatter: KnowledgeFrontmatter;
	body: string;
	source: string;
};

export class KnowledgeBuildError extends Error {
	readonly issues: string[];

	constructor(issues: string[]) {
		super(issues.join('\n'));
		this.name = 'KnowledgeBuildError';
		this.issues = issues;
	}
}

export async function buildKnowledge(
	options: BuildKnowledgeOptions = {}
): Promise<BuildKnowledgeResult> {
	const issues: string[] = [];
	const warnings: string[] = [];
	const files = await listMarkdownFiles(knowledgeRoot);

	if (files.length === 0) {
		throw new KnowledgeBuildError([
			'No se ha encontrado ningún archivo Markdown en knowledge/'
		]);
	}

	const parsedFiles: ParsedFile[] = [];
	for (const file of files) {
		const parsed = await parseKnowledgeFile(file, issues);
		if (parsed) {
			parsedFiles.push(parsed);
		}
	}

	validateEntries(parsedFiles, issues, warnings);

	if (issues.length > 0) {
		throw new KnowledgeBuildError(issues);
	}

	const entriesById = new Map(
		parsedFiles.map(parsed => [parsed.frontmatter.id, parsed])
	);

	for (const parsed of parsedFiles) {
		const missing = findMissingWikiLinks(parsed.body, entriesById);
		for (const target of missing) {
			issues.push(
				`${parsed.source}: el enlace [[${target}]] apunta a una entrada inexistente`
			);
		}
	}

	if (issues.length > 0) {
		throw new KnowledgeBuildError(issues);
	}

	const included = options.includeDrafts
		? parsedFiles
		: parsedFiles.filter(parsed => parsed.frontmatter.status !== 'draft');
	const includedIds = new Set(included.map(parsed => parsed.frontmatter.id));
	const relatedBy = new Map<string, string[]>();
	for (const parsed of included) {
		for (const relatedId of parsed.frontmatter.related) {
			if (!includedIds.has(relatedId)) {
				continue;
			}
			const ids = relatedBy.get(relatedId) ?? [];
			if (!ids.includes(parsed.frontmatter.id)) {
				ids.push(parsed.frontmatter.id);
			}
			relatedBy.set(relatedId, ids);
		}
	}

	if (!options.includeDrafts) {
		validatePublishedDependencies(included, parsedFiles, issues);
		if (issues.length > 0) {
			throw new KnowledgeBuildError(issues);
		}
	}

	const publishedEntriesById = new Map(
		included.map(parsed => [parsed.frontmatter.id, parsed])
	);
	const entries = included.map(parsed => {
		const rewrittenBody = rewriteWikiLinks(parsed.body, publishedEntriesById);
		const entry: KnowledgeEntry = {
			id: parsed.frontmatter.id,
			title: parsed.frontmatter.title,
			type: parsed.frontmatter.type,
			status: parsed.frontmatter.status,
			summary: parsed.frontmatter.summary,
			aliases: uniqueNormalized(parsed.frontmatter.aliases),
			tags: uniqueNormalized(parsed.frontmatter.tags),
			updated: parsed.frontmatter.updated,
			owner: parsed.frontmatter.owner,
			related: [...new Set(parsed.frontmatter.related)],
			relatedBy: [...(relatedBy.get(parsed.frontmatter.id) ?? [])].sort(),
			references: parsed.frontmatter.references,
			visibility: parsed.frontmatter.visibility,
			body: rewrittenBody,
			source: parsed.source,
			stale: isStale(parsed.frontmatter.review_by),
			deprecated: parsed.frontmatter.status === 'deprecated',
			url: `knowledge://entry/${parsed.frontmatter.id}`
		};

		if (parsed.frontmatter.review_by) {
			entry.reviewBy = parsed.frontmatter.review_by;
		}
		if (parsed.frontmatter.superseded_by) {
			entry.supersededBy = parsed.frontmatter.superseded_by;
		}
		if (parsed.frontmatter.family) {
			entry.family = parsed.frontmatter.family;
		}
		if (parsed.frontmatter.form_factor) {
			entry.formFactor = parsed.frontmatter.form_factor;
		}
		if (parsed.frontmatter.vendor) {
			entry.vendor = parsed.frontmatter.vendor;
		}

		return knowledgeEntrySchema.parse(entry);
	});

	entries.sort((left, right) => left.id.localeCompare(right.id));

	const version = createHash('sha256')
		.update(JSON.stringify(entries))
		.digest('hex')
		.slice(0, 12);
	const bundle = knowledgeBundleSchema.parse({
		version,
		generatedAt: new Date().toISOString(),
		entries
	});
	const index = createSearchIndex(entries);
	const manifest = createManifest(bundle);

	return {bundle, index, manifest, warnings};
}

export async function writeGenerated(
	result: BuildKnowledgeResult
): Promise<void> {
	await mkdir(generatedRoot, {recursive: true});
	await Promise.all([
		writeFile(
			path.join(generatedRoot, 'knowledge.json'),
			`${JSON.stringify(result.bundle, null, '\t')}\n`,
			'utf8'
		),
		writeFile(
			path.join(generatedRoot, 'knowledge-index.json'),
			`${JSON.stringify(result.index.toJSON())}\n`,
			'utf8'
		),
		writeFile(
			path.join(generatedRoot, 'manifest.json'),
			`${JSON.stringify(result.manifest, null, '\t')}\n`,
			'utf8'
		)
	]);
}

async function listMarkdownFiles(directory: string): Promise<string[]> {
	const directoryEntries = await readdir(directory, {withFileTypes: true});
	const files: string[] = [];

	for (const entry of directoryEntries) {
		if (entry.name === '_templates' || entry.name === 'README.md') {
			continue;
		}

		const fullPath = path.join(directory, entry.name);
		if (entry.isDirectory()) {
			files.push(...(await listMarkdownFiles(fullPath)));
		} else if (entry.isFile() && entry.name.endsWith('.md')) {
			files.push(fullPath);
		}
	}

	return files.sort();
}

async function parseKnowledgeFile(
	filePath: string,
	issues: string[]
): Promise<ParsedFile | undefined> {
	const raw = await readFile(filePath, 'utf8');
	const source = path.relative(appRoot, filePath).split(path.sep).join('/');
	const parsed = matter(raw);
	const result = knowledgeFrontmatterSchema.safeParse(parsed.data);

	if (!result.success) {
		for (const issue of result.error.issues) {
			issues.push(
				`${source}: ${issue.path.join('.') || 'frontmatter'}: ${issue.message}`
			);
		}
		return undefined;
	}

	const expectedId = path.basename(filePath, '.md');
	if (result.data.id !== expectedId) {
		issues.push(
			`${source}: el id "${result.data.id}" debe coincidir con el nombre del archivo "${expectedId}.md"`
		);
	}

	const relativeToKnowledge = path.relative(knowledgeRoot, filePath);
	const folder = relativeToKnowledge.split(path.sep)[0];
	const folderType = folder === 'projects' ? 'project' : folder;
	if (folderType !== result.data.type) {
		issues.push(
			`${source}: la carpeta "${folder}" no coincide con type="${result.data.type}"`
		);
	}

	const body = parsed.content.trim();
	if (body.length === 0) {
		issues.push(`${source}: el cuerpo Markdown está vacío`);
	}

	if (body.length > MAX_ENTRY_BYTES) {
		issues.push(
			`${source}: la entrada supera ${MAX_ENTRY_BYTES} bytes; divídela en entradas más pequeñas`
		);
	}

	for (const pattern of SECRET_PATTERNS) {
		if (pattern.test(raw)) {
			issues.push(
				`${source}: parece contener un secreto (${pattern.source}); no guardes credenciales en knowledge/`
			);
		}
	}

	return {
		frontmatter: result.data,
		body,
		source
	};
}

function validateEntries(
	parsedFiles: ParsedFile[],
	issues: string[],
	warnings: string[]
): void {
	const ids = new Set<string>();
	const idByNormalized = new Map<string, string>();
	const aliasOwners = new Map<string, string>();
	const titleOwners = new Map<string, string>();
	const today = new Date().toISOString().slice(0, 10);

	for (const parsed of parsedFiles) {
		const {frontmatter, source} = parsed;
		if (ids.has(frontmatter.id)) {
			issues.push(`${source}: id duplicado "${frontmatter.id}"`);
		}
		ids.add(frontmatter.id);
		idByNormalized.set(normalizeTerm(frontmatter.id), frontmatter.id);

		const normalizedTitle = normalizeTerm(frontmatter.title);
		const titleOwner = titleOwners.get(normalizedTitle);
		if (titleOwner && titleOwner !== frontmatter.id) {
			warnings.push(
				`${source}: el título "${frontmatter.title}" también lo usa "${titleOwner}"`
			);
		}
		titleOwners.set(normalizedTitle, frontmatter.id);

		if (frontmatter.review_by && frontmatter.review_by < today) {
			warnings.push(
				`${source}: review_by=${frontmatter.review_by} ya ha pasado; revisa la entrada`
			);
		}
		if (frontmatter.updated > today) {
			warnings.push(
				`${source}: updated=${frontmatter.updated} está en el futuro`
			);
		}
		if (frontmatter.status === 'deprecated' && !frontmatter.superseded_by) {
			warnings.push(
				`${source}: la entrada está deprecated pero no indica superseded_by`
			);
		}
	}

	for (const parsed of parsedFiles) {
		const {frontmatter, source} = parsed;
		const seenAliases = new Set<string>();

		for (const alias of frontmatter.aliases) {
			const normalized = normalizeTerm(alias);
			if (normalized.length === 0) {
				issues.push(`${source}: alias vacío`);
				continue;
			}
			if (normalized === normalizeTerm(frontmatter.id)) {
				continue;
			}
			if (seenAliases.has(normalized)) {
				warnings.push(`${source}: alias duplicado "${alias}"`);
				continue;
			}
			seenAliases.add(normalized);

			const idOwner = idByNormalized.get(normalized);
			if (idOwner && idOwner !== frontmatter.id) {
				issues.push(
					`${source}: el alias "${alias}" coincide con el id de "${idOwner}"`
				);
			}

			const owner = aliasOwners.get(normalized);
			if (owner && owner !== frontmatter.id) {
				issues.push(`${source}: el alias "${alias}" ya lo usa "${owner}"`);
			}
			aliasOwners.set(normalized, frontmatter.id);
		}

		for (const relatedId of frontmatter.related) {
			if (relatedId === frontmatter.id) {
				warnings.push(`${source}: la entrada se referencia a sí misma`);
			}
			if (!ids.has(relatedId)) {
				issues.push(
					`${source}: related apunta a "${relatedId}", que no existe`
				);
			}
		}

		if (frontmatter.superseded_by) {
			const target = parsedFiles.find(
				entry => entry.frontmatter.id === frontmatter.superseded_by
			);
			if (!target) {
				issues.push(
					`${source}: superseded_by apunta a "${frontmatter.superseded_by}", que no existe`
				);
			} else if (target.frontmatter.status === 'deprecated') {
				issues.push(
					`${source}: superseded_by debe apuntar a una entrada no deprecated`
				);
			}
		}
	}

	for (const parsed of parsedFiles) {
		const tags = new Set<string>();
		for (const tag of parsed.frontmatter.tags) {
			if (tags.has(tag)) {
				warnings.push(`${parsed.source}: tag duplicado "${tag}"`);
			}
			tags.add(tag);
		}
	}
}

function validatePublishedDependencies(
	included: ParsedFile[],
	all: ParsedFile[],
	issues: string[]
): void {
	const includedIds = new Set(included.map(parsed => parsed.frontmatter.id));
	const allIds = new Set(all.map(parsed => parsed.frontmatter.id));

	for (const parsed of included) {
		for (const relatedId of parsed.frontmatter.related) {
			if (!allIds.has(relatedId)) {
				continue;
			}
			if (!includedIds.has(relatedId)) {
				issues.push(
					`${parsed.source}: related apunta a "${relatedId}", que es un borrador y no se publica`
				);
			}
		}
	}
}

function findMissingWikiLinks(
	body: string,
	entriesById: Map<string, ParsedFile>
): string[] {
	const missing: string[] = [];
	for (const match of body.matchAll(WIKI_LINK_PATTERN)) {
		const target = match[1];
		if (!entriesById.has(target)) {
			missing.push(target);
		}
	}
	return missing;
}

function rewriteWikiLinks(
	body: string,
	entriesById: Map<string, ParsedFile>
): string {
	let result = '';
	let lastIndex = 0;
	let match = WIKI_LINK_PATTERN.exec(body);

	while (match) {
		const target = match[1];
		const label = match[2];
		const entry = entriesById.get(target);
		const title = label ?? entry?.frontmatter.title ?? target;
		const start = match.index;
		result += body.slice(lastIndex, start);
		result += entry
			? `[${escapeMarkdownLabel(title)}](knowledge://entry/${target})`
			: escapeMarkdownLabel(title);
		lastIndex = start + match[0].length;
		match = WIKI_LINK_PATTERN.exec(body);
	}

	result += body.slice(lastIndex);
	return result;
}

function escapeMarkdownLabel(value: string): string {
	return value.replace(/\]/g, '\\]');
}

function uniqueNormalized(values: string[]): string[] {
	const seen = new Set<string>();
	const result: string[] = [];
	for (const value of values) {
		const key = normalizeTerm(value);
		if (!seen.has(key)) {
			seen.add(key);
			result.push(value);
		}
	}
	return result;
}

function isStale(reviewBy: string | undefined): boolean {
	if (!reviewBy) {
		return false;
	}
	return reviewBy < new Date().toISOString().slice(0, 10);
}

function createManifest(bundle: KnowledgeBundle): BuildManifest {
	const types: Record<string, number> = {};
	const tags: Record<string, number> = {};

	for (const entry of bundle.entries) {
		types[entry.type] = (types[entry.type] ?? 0) + 1;
		for (const tag of entry.tags) {
			tags[tag] = (tags[tag] ?? 0) + 1;
		}
	}

	return {
		version: bundle.version,
		entryCount: bundle.entries.length,
		types,
		tags
	};
}

function formatZodError(error: unknown): string {
	return error instanceof Error ? error.message : String(error);
}

async function main(): Promise<void> {
	const includeDrafts = process.argv.includes('--include-drafts');
	const check = process.argv.includes('--check');

	try {
		const result = await buildKnowledge({
			includeDrafts: check ? true : includeDrafts
		});

		for (const warning of result.warnings) {
			writeError(`warning: ${warning}`);
		}

		if (!check) {
			await writeGenerated(result);
		}

		writeLine(
			`knowledge: ${result.bundle.entries.length} entradas, versión ${result.bundle.version}`
		);
		writeLine(
			`tipos: ${Object.entries(result.manifest.types)
				.map(([type, count]) => `${type}=${count}`)
				.join(', ')}`
		);
		if (result.warnings.length > 0) {
			writeLine(`avisos: ${result.warnings.length}`);
		}
		if (check) {
			writeLine('validación completada sin escribir archivos generados');
		} else {
			writeLine(`generado en ${path.relative(appRoot, generatedRoot)}/`);
		}
	} catch (error) {
		if (error instanceof KnowledgeBuildError) {
			for (const issue of error.issues) {
				writeError(`error: ${issue}`);
			}
			process.exitCode = 1;
			return;
		}
		writeError(`error: ${formatZodError(error)}`);
		process.exitCode = 1;
	}
}

function writeLine(message: string): void {
	process.stdout.write(`${message}\n`);
}

function writeError(message: string): void {
	process.stderr.write(`${message}\n`);
}

const isEntrypoint =
	process.argv[1] !== undefined &&
	path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isEntrypoint) {
	await main();
}
