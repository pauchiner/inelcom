import type {Options, SearchOptions} from 'minisearch';
import {normalizeTerm, tokenize} from './normalize';
import type {KnowledgeSearchDocument} from './types';

export const MINI_SEARCH_OPTIONS = {
	fields: ['title', 'aliases', 'summary', 'tags', 'body'],
	storeFields: [],
	idField: 'id',
	tokenize,
	processTerm: (term: string) => {
		const normalized = normalizeTerm(term);
		return normalized.length > 0 ? normalized : null;
	}
} satisfies Options<KnowledgeSearchDocument>;

export const DEFAULT_SEARCH_OPTIONS = {
	boost: {
		title: 4,
		aliases: 5,
		summary: 2,
		tags: 2,
		body: 1
	},
	fuzzy: 0.2,
	prefix: true,
	combineWith: 'OR'
} satisfies SearchOptions;
