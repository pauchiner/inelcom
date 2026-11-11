import {buildKnowledge} from '../scripts/build-knowledge';
import {createRepository} from '../src/core/repository';
import {createSearchIndex} from '../src/core/search';
import {knowledgeEntrySchema, type KnowledgeEntry} from '../src/core/schema';

export const built = await buildKnowledge({includeDrafts: true});
export const repository = createRepository(built.bundle);
export const index = createSearchIndex(repository.entries);

const baseEntry: KnowledgeEntry = {
	id: 'prueba',
	title: 'Prueba',
	type: 'glossary',
	status: 'active',
	summary: 'Entrada de prueba para los tests unitarios.',
	aliases: ['Prueba'],
	tags: ['prueba'],
	updated: '2026-11-10',
	owner: 'SAI',
	related: [],
	relatedBy: [],
	references: [],
	visibility: 'internal',
	body: '# Prueba\n\nContenido de prueba.',
	source: 'knowledge/glossary/prueba.md',
	stale: false,
	deprecated: false,
	url: 'knowledge://entry/prueba'
};

export function makeEntry(overrides: Partial<KnowledgeEntry>): KnowledgeEntry {
	return knowledgeEntrySchema.parse({
		...baseEntry,
		...overrides
	});
}
