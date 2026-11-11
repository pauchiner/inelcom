import type {KnowledgeEntry, KnowledgeStatus, KnowledgeType} from './schema';

export type KnowledgeSearchDocument = {
	id: string;
	title: string;
	summary: string;
	type: KnowledgeType;
	status: KnowledgeStatus;
	updated: string;
	aliases: string[];
	tags: string[];
	body: string;
	url: string;
	source: string;
	stale: boolean;
	deprecated: boolean;
	supersededBy?: string;
};

export type KnowledgeSearchResult = {
	id: string;
	title: string;
	url: string;
	summary: string;
	type: KnowledgeType;
	status: KnowledgeStatus;
	updated: string;
	score: number;
	stale: boolean;
	deprecated: boolean;
	supersededBy?: string;
};

export type KnowledgeListEntry = {
	id: string;
	title: string;
	type: KnowledgeType;
	status: KnowledgeStatus;
	summary: string;
	updated: string;
	tags: string[];
};

export type KnowledgeListResult = {
	entries: KnowledgeListEntry[];
	total: number;
	facets: {
		types: Record<string, number>;
		tags: Record<string, number>;
	};
};

export type KnowledgeResolveMatch = 'exact' | 'prefix' | 'fuzzy';

export type KnowledgeResolveCandidate = {
	id: string;
	title: string;
	type: KnowledgeType;
	match: KnowledgeResolveMatch;
	confidence: number;
};

export type KnowledgeResolveResult = {
	candidates: KnowledgeResolveCandidate[];
};

export type KnowledgeFetchResult = {
	entry: KnowledgeEntry;
};
