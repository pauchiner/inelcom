import {describe, expect, test} from 'bun:test';
import {fetchKnowledge} from '../src/core/tools/fetch';
import {listKnowledge} from '../src/core/tools/list';
import {resolveKnowledge} from '../src/core/tools/resolve';
import {repository} from './support';

describe('fetchKnowledge', () => {
	test('devuelve la entrada por id', () => {
		const result = fetchKnowledge(repository, {id: 'orj3'});

		expect(result.ok).toBe(true);
		if (result.ok) {
			expect(result.entry.id).toBe('orj3');
			expect(result.entry.source).toBe('knowledge/hardware/orj3.md');
		}
	});

	test('acepta un alias', () => {
		const result = fetchKnowledge(repository, {id: 'LliureX'});

		expect(result.ok).toBe(true);
		if (result.ok) {
			expect(result.entry.id).toBe('lliurex');
		}
	});

	test('sugiere entradas parecidas cuando no existe', () => {
		const result = fetchKnowledge(repository, {id: 'swj9'});

		expect(result.ok).toBe(false);
		if (!result.ok) {
			expect(result.message).toContain('swj9');
			expect(result.message).toContain('swj1');
		}
	});
});

describe('resolveKnowledge', () => {
	test('resuelve un id exacto con confianza máxima', () => {
		const result = resolveKnowledge(repository, 'ORJ3');

		expect(result.candidates).toHaveLength(1);
		expect(result.candidates[0]?.id).toBe('orj3');
		expect(result.candidates[0]?.match).toBe('exact');
		expect(result.candidates[0]?.confidence).toBe(1);
	});

	test('resuelve prefijos', () => {
		const result = resolveKnowledge(repository, 'SWJ');

		expect(result.candidates.map(candidate => candidate.id).sort()).toEqual([
			'swj1',
			'swj2',
			'swj3'
		]);
	});

	test('resuelve erratas como candidatos difusos', () => {
		const result = resolveKnowledge(repository, 'orj4');
		const candidate = result.candidates.find(item => item.id === 'orj3');

		expect(candidate?.match).toBe('fuzzy');
	});

	test('devuelve una lista vacía para un término vacío', () => {
		expect(resolveKnowledge(repository, '  ')).toEqual({candidates: []});
	});
});

describe('listKnowledge', () => {
	test('lista todas las entradas y cuenta los tipos', () => {
		const result = listKnowledge(repository, {limit: 100});

		expect(result.total).toBe(77);
		expect(result.facets.types.hardware).toBe(70);
		expect(result.facets.types.project).toBe(3);
		expect(result.facets.types.network).toBe(3);
		expect(result.entries).toHaveLength(77);
	});

	test('pagina con limit y offset', () => {
		const firstPage = listKnowledge(repository, {limit: 2, offset: 0});
		const secondPage = listKnowledge(repository, {limit: 2, offset: 2});

		expect(firstPage.entries).toHaveLength(2);
		expect(secondPage.entries).toHaveLength(2);
		expect(firstPage.entries[0]?.id).not.toBe(secondPage.entries[0]?.id);
	});

	test('filtra por tipo', () => {
		const result = listKnowledge(repository, {type: 'project'});

		expect(result.total).toBe(3);
		expect(result.entries.every(entry => entry.type === 'project')).toBe(true);
	});

	test('filtra por etiqueta', () => {
		const result = listKnowledge(repository, {tag: 'switch'});

		expect(result.total).toBe(3);
	});
});
