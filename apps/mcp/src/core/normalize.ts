export function normalizeTerm(value: string): string {
	return value
		.normalize('NFD')
		.replace(/\p{M}/gu, '')
		.toLowerCase()
		.replace(/\s+/g, ' ')
		.trim();
}

export function tokenize(value: string): string[] {
	return normalizeTerm(value)
		.split(/[^\p{L}\p{N}]+/u)
		.filter(term => term.length > 0);
}

export function toTagKey(value: string): string {
	return normalizeTerm(value)
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '');
}
