import type {KnowledgeRepository} from '../repository';
import type {
	KnowledgeResolveCandidate,
	KnowledgeResolveMatch,
	KnowledgeResolveResult
} from '../types';
import {normalizeTerm} from '../normalize';

export function resolveKnowledge(
	repository: KnowledgeRepository,
	term: string
): KnowledgeResolveResult {
	const query = normalizeTerm(term);
	if (query.length === 0 || query.length > 120) {
		return {candidates: []};
	}

	const found = new Map<string, KnowledgeResolveCandidate>();

	const add = (
		id: string,
		match: KnowledgeResolveMatch,
		confidence: number
	): void => {
		const entry = repository.getById(id);
		if (!entry) {
			return;
		}
		const current = found.get(entry.id);
		if (!current || confidence > current.confidence) {
			found.set(entry.id, {
				id: entry.id,
				title: entry.title,
				type: entry.type,
				match,
				confidence
			});
		}
	};

	for (const entry of repository.find(term)) {
		add(entry.id, 'exact', 1);
	}

	const exactMatches = [...found.values()];
	if (exactMatches.length > 0) {
		return {candidates: exactMatches.slice(0, 5)};
	}

	for (const entry of repository.entries) {
		const keys = [entry.id, entry.title, ...entry.aliases];
		if (keys.some(key => normalizeTerm(key).startsWith(query))) {
			add(entry.id, 'prefix', 0.8);
		}
	}

	if (query.length >= 4) {
		const maxDistance = query.length <= 5 ? 1 : 2;
		for (const entry of repository.entries) {
			const keys = [entry.id, entry.title, ...entry.aliases];
			let best = maxDistance + 1;
			for (const key of keys) {
				const normalized = normalizeTerm(key);
				if (Math.abs(normalized.length - query.length) > maxDistance) {
					continue;
				}
				best = Math.min(best, levenshtein(query, normalized));
			}
			if (best <= maxDistance) {
				const confidence = Math.max(0.3, 0.7 - best * 0.15);
				add(entry.id, 'fuzzy', confidence);
			}
		}
	}

	return {
		candidates: [...found.values()]
			.sort((left, right) => right.confidence - left.confidence)
			.slice(0, 5)
	};
}

function levenshtein(left: string, right: string): number {
	if (left === right) {
		return 0;
	}
	if (left.length === 0) {
		return right.length;
	}
	if (right.length === 0) {
		return left.length;
	}

	let previous = Array.from({length: right.length + 1}, (_, index) => index);

	for (let row = 1; row <= left.length; row += 1) {
		const current = [row];
		for (let column = 1; column <= right.length; column += 1) {
			const cost = left[row - 1] === right[column - 1] ? 0 : 1;
			current[column] = Math.min(
				current[column - 1] + 1,
				previous[column] + 1,
				previous[column - 1] + cost
			);
		}
		previous = current;
	}

	return previous[right.length];
}
