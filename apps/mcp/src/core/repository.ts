import type {KnowledgeBundle, KnowledgeEntry, KnowledgeType} from './schema';
import {normalizeTerm} from './normalize';

export type KnowledgeListFilter = {
	type?: KnowledgeType;
	tag?: string;
	includeDeprecated?: boolean;
};

export type KnowledgeRepository = {
	bundle: KnowledgeBundle;
	entries: KnowledgeEntry[];
	getById(id: string): KnowledgeEntry | undefined;
	find(term: string): KnowledgeEntry[];
	get(term: string): KnowledgeEntry | undefined;
	list(filter?: KnowledgeListFilter): KnowledgeEntry[];
};

function isKnowledgeEntry(
	entry: KnowledgeEntry | undefined
): entry is KnowledgeEntry {
	return entry !== undefined;
}

export function createRepository(bundle: KnowledgeBundle): KnowledgeRepository {
	const byId = new Map<string, KnowledgeEntry>();
	const byAlias = new Map<string, string[]>();

	for (const entry of bundle.entries) {
		byId.set(entry.id, entry);
	}

	for (const entry of bundle.entries) {
		const keys = [entry.id, ...entry.aliases];
		for (const key of keys) {
			const normalized = normalizeTerm(key);
			const ids = byAlias.get(normalized) ?? [];
			if (!ids.includes(entry.id)) {
				ids.push(entry.id);
			}
			byAlias.set(normalized, ids);
		}
	}

	return {
		bundle,
		entries: bundle.entries,
		getById(id) {
			return byId.get(id.trim());
		},
		find(term) {
			const trimmed = term.trim();
			if (trimmed.length === 0) {
				return [];
			}

			const direct = byId.get(trimmed);
			if (direct) {
				return [direct];
			}

			const ids = byAlias.get(normalizeTerm(trimmed)) ?? [];
			return ids.map(id => byId.get(id)).filter(isKnowledgeEntry);
		},
		get(term) {
			return this.find(term)[0];
		},
		list(filter = {}) {
			const normalizedTag = filter.tag ? normalizeTerm(filter.tag) : undefined;
			return bundle.entries
				.filter(entry => {
					if (filter.type && entry.type !== filter.type) {
						return false;
					}
					if (!filter.includeDeprecated && entry.status === 'deprecated') {
						return false;
					}
					if (
						normalizedTag &&
						!entry.tags.some(tag => normalizeTerm(tag) === normalizedTag)
					) {
						return false;
					}
					return true;
				})
				.sort((left, right) => left.title.localeCompare(right.title, 'es'));
		}
	};
}
