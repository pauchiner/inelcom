import type {KnowledgeRepository} from '../repository';
import type {KnowledgeType} from '../schema';
import type {KnowledgeListEntry, KnowledgeListResult} from '../types';

export type ListKnowledgeInput = {
	type?: KnowledgeType;
	tag?: string;
	limit?: number;
	offset?: number;
	includeDeprecated?: boolean;
};

function toListEntry(entry: {
	id: string;
	title: string;
	type: KnowledgeType;
	status: 'draft' | 'active' | 'deprecated';
	summary: string;
	updated: string;
	tags: string[];
}): KnowledgeListEntry {
	return {
		id: entry.id,
		title: entry.title,
		type: entry.type,
		status: entry.status,
		summary: entry.summary,
		updated: entry.updated,
		tags: entry.tags
	};
}

export function listKnowledge(
	repository: KnowledgeRepository,
	input: ListKnowledgeInput
): KnowledgeListResult {
	if (input.tag && input.tag.trim().length > 80) {
		return {entries: [], total: 0, facets: {types: {}, tags: {}}};
	}
	const all = repository.list({
		type: input.type,
		tag: input.tag,
		includeDeprecated: input.includeDeprecated ?? false
	});
	const limit = Math.min(Math.max(input.limit ?? 20, 1), 100);
	const offset = Math.max(input.offset ?? 0, 0);

	const typeCounts: Record<string, number> = {};
	const tagCounts: Record<string, number> = {};

	for (const entry of all) {
		typeCounts[entry.type] = (typeCounts[entry.type] ?? 0) + 1;
		for (const tag of entry.tags) {
			tagCounts[tag] = (tagCounts[tag] ?? 0) + 1;
		}
	}

	return {
		entries: all.slice(offset, offset + limit).map(toListEntry),
		total: all.length,
		facets: {
			types: typeCounts,
			tags: tagCounts
		}
	};
}
