import {buildKnowledge} from './build-knowledge';
import {createRepository} from '../src/core/repository';
import type {KnowledgeType} from '../src/core/schema';
import {KNOWLEDGE_TYPES} from '../src/core/schema';
import {createSearchIndex, searchKnowledge} from '../src/core/search';

type QueryOptions = {
	query: string;
	type?: KnowledgeType;
	limit: number;
	publishedOnly: boolean;
};

function writeLine(message: string): void {
	process.stdout.write(`${message}\n`);
}

function writeError(message: string): void {
	process.stderr.write(`${message}\n`);
}

function parseArgs(argv: string[]): QueryOptions {
	const positional: string[] = [];
	let type: KnowledgeType | undefined;
	let limit = 5;
	let publishedOnly = false;

	for (const argument of argv) {
		if (argument === '--published') {
			publishedOnly = true;
			continue;
		}

		if (argument.startsWith('--type=')) {
			const value = argument.slice('--type='.length);
			if (!isKnowledgeType(value)) {
				throw new Error(
					`Tipo desconocido "${value}". Valores: ${KNOWLEDGE_TYPES.join(', ')}.`
				);
			}
			type = value;
			continue;
		}

		if (argument.startsWith('--limit=')) {
			const value = Number.parseInt(argument.slice('--limit='.length), 10);
			if (!Number.isInteger(value) || value < 1 || value > 50) {
				throw new Error('--limit debe ser un número entre 1 y 50.');
			}
			limit = value;
			continue;
		}

		if (argument.startsWith('--')) {
			throw new Error(`Opción desconocida "${argument}".`);
		}

		positional.push(argument);
	}

	return {
		query: positional.join(' ').trim(),
		type,
		limit,
		publishedOnly
	};
}

function isKnowledgeType(value: string): value is KnowledgeType {
	return KNOWLEDGE_TYPES.some(type => type === value);
}

async function main(): Promise<void> {
	const options = parseArgs(process.argv.slice(2));

	if (options.query.length === 0) {
		writeError(
			'Uso: bun run knowledge:query [--type=hardware] [--limit=5] [--published] <texto>'
		);
		process.exitCode = 1;
		return;
	}

	const built = await buildKnowledge({
		includeDrafts: !options.publishedOnly
	});
	const repository = createRepository(built.bundle);
	const index = createSearchIndex(repository.entries);
	const results = searchKnowledge(index, repository, {
		query: options.query,
		type: options.type,
		limit: options.limit
	});

	if (results.length === 0) {
		writeLine(`Sin resultados para "${options.query}".`);
		process.exitCode = 1;
		return;
	}

	for (const result of results) {
		writeLine(
			`${result.title} (${result.id}) · ${result.type} · ${result.status} · puntuación ${result.score.toFixed(2)}`
		);
		writeLine(`  ${result.summary}`);
		writeLine(`  ${result.url}`);
		if (result.deprecated) {
			writeLine(
				`  obsoleta${result.supersededBy ? `; sustituida por ${result.supersededBy}` : ''}`
			);
		}
		if (result.stale) {
			writeLine('  pendiente de revisión');
		}
		writeLine('');
	}
}

await main();
