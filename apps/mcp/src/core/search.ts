import MiniSearch from 'minisearch';
import type {KnowledgeEntry, KnowledgeType} from './schema';
import type {KnowledgeSearchDocument, KnowledgeSearchResult} from './types';
import {DEFAULT_SEARCH_OPTIONS, MINI_SEARCH_OPTIONS} from './search-config';
import type {KnowledgeRepository} from './repository';

export type SearchKnowledgeInput = {
	query: string;
	type?: KnowledgeType;
	limit?: number;
};

export function toSearchDocument(
	entry: KnowledgeEntry
): KnowledgeSearchDocument {
	const document: KnowledgeSearchDocument = {
		id: entry.id,
		title: entry.title,
		summary: entry.summary,
		type: entry.type,
		status: entry.status,
		updated: entry.updated,
		aliases: entry.aliases,
		tags: entry.tags,
		body: entry.body,
		url: entry.url,
		source: entry.source,
		stale: entry.stale,
		deprecated: entry.deprecated
	};

	if (entry.supersededBy) {
		document.supersededBy = entry.supersededBy;
	}

	return document;
}

export function createSearchIndex(
	entries: readonly KnowledgeEntry[]
): MiniSearch<KnowledgeSearchDocument> {
	const index = new MiniSearch<KnowledgeSearchDocument>(MINI_SEARCH_OPTIONS);
	index.addAll(entries.map(toSearchDocument));
	return index;
}

export function loadSearchIndex(
	serialized: unknown
): MiniSearch<KnowledgeSearchDocument> {
	const json = JSON.stringify(serialized);
	if (json === undefined) {
		throw new Error('The generated search index is empty');
	}
	return MiniSearch.loadJSON<KnowledgeSearchDocument>(
		json,
		MINI_SEARCH_OPTIONS
	);
}

export function toSearchResult(
	entry: KnowledgeEntry,
	score: number
): KnowledgeSearchResult {
	const result: KnowledgeSearchResult = {
		id: entry.id,
		title: entry.title,
		url: entry.url,
		summary: entry.summary,
		type: entry.type,
		status: entry.status,
		updated: entry.updated,
		score,
		stale: entry.stale,
		deprecated: entry.deprecated
	};

	if (entry.supersededBy) {
		result.supersededBy = entry.supersededBy;
	}

	return result;
}

function statusRank(result: KnowledgeSearchResult): number {
	let rank = result.score;
	if (result.deprecated) {
		rank -= 5;
	}
	if (result.stale) {
		rank -= 1;
	}
	return rank;
}

export function searchKnowledge(
	index: MiniSearch<KnowledgeSearchDocument>,
	repository: KnowledgeRepository,
	input: SearchKnowledgeInput
): KnowledgeSearchResult[] {
	const query = input.query.trim();
	if (query.length === 0 || query.length > 500) {
		return [];
	}

	const limit = Math.min(Math.max(input.limit ?? 5, 1), 20);
	const exactMatches = repository
		.find(query)
		.filter(entry => !input.type || entry.type === input.type);

	if (exactMatches.length > 0) {
		return exactMatches
			.map(entry => toSearchResult(entry, 1_000))
			.slice(0, limit);
	}

	const rawResults = index.search(query, {
		...DEFAULT_SEARCH_OPTIONS,
		filter: result => {
			if (typeof result.id !== 'string') {
				return false;
			}
			const entry = repository.getById(result.id);
			return Boolean(entry && (!input.type || entry.type === input.type));
		}
	});

	const results: KnowledgeSearchResult[] = [];

	for (const raw of rawResults) {
		if (typeof raw.id !== 'string') {
			continue;
		}
		const entry = repository.getById(raw.id);
		if (entry) {
			results.push(toSearchResult(entry, raw.score));
		}
	}

	return results
		.sort((left, right) => statusRank(right) - statusRank(left))
		.slice(0, limit);
}
