import {describe, expect, test} from 'bun:test';
import {createRepository} from '../src/core/repository';
import {knowledgeBundleSchema} from '../src/core/schema';
import {createSearchIndex, searchKnowledge} from '../src/core/search';
import {makeEntry, repository, index} from './support';

describe('searchKnowledge (datos semilla)', () => {
	test('el id exacto aparece primero y no arrastra resultados difusos', () => {
		const results = searchKnowledge(index, repository, {query: 'ORJ3'});

		expect(results.map(result => result.id)).toEqual(['orj3']);
	});

	test('encuentra por texto en el resumen', () => {
		const results = searchKnowledge(index, repository, {query: 'informatica'});

		expect(results.some(result => result.id === 'rai')).toBe(true);
	});

	test('la búsqueda no distingue acentos', () => {
		const withAccent = searchKnowledge(index, repository, {
			query: 'informática'
		});
		const withoutAccent = searchKnowledge(index, repository, {
			query: 'informatica'
		});

		expect(withoutAccent.map(result => result.id)).toEqual(
			withAccent.map(result => result.id)
		);
	});

	test('filtra por tipo', () => {
		const results = searchKnowledge(index, repository, {
			query: 'lliurex',
			type: 'hardware'
		});

		expect(results.every(result => result.type === 'hardware')).toBe(true);
	});

	test('respeta el límite', () => {
		const results = searchKnowledge(index, repository, {
			query: 'red',
			limit: 2
		});

		expect(results.length).toBeLessThanOrEqual(2);
	});

	test('una consulta vacía no devuelve resultados', () => {
		expect(searchKnowledge(index, repository, {query: '   '})).toEqual([]);
	});
});

describe('searchKnowledge (ranking)', () => {
	const bundle = knowledgeBundleSchema.parse({
		version: 'test',
		generatedAt: '2026-11-10T00:00:00.000Z',
		entries: [
			makeEntry({
				id: 'router-nuevo',
				title: 'Router nuevo',
				summary: 'Router de sustitución para el centro.',
				aliases: ['router-nuevo'],
				body: '# Router nuevo\n\nEquipo router activo.'
			}),
			makeEntry({
				id: 'router-antiguo',
				title: 'Router antiguo',
				summary: 'Router retirado del centro.',
				aliases: ['router-antiguo'],
				body: '# Router antiguo\n\nEquipo router obsoleto.',
				status: 'deprecated',
				supersededBy: 'router-nuevo',
				deprecated: true
			})
		]
	});
	const syntheticRepository = createRepository(bundle);
	const syntheticIndex = createSearchIndex(syntheticRepository.entries);

	test('las entradas obsoletas pierden frente a las activas', () => {
		const results = searchKnowledge(syntheticIndex, syntheticRepository, {
			query: 'router'
		});

		expect(results[0]?.id).toBe('router-nuevo');
		expect(
			results.find(result => result.id === 'router-antiguo')?.deprecated
		).toBe(true);
	});

	test('una entrada obsoleta conserva su referencia de sustitución', () => {
		const results = searchKnowledge(syntheticIndex, syntheticRepository, {
			query: 'router antiguo'
		});
		const deprecated = results.find(result => result.id === 'router-antiguo');

		expect(deprecated?.supersededBy).toBe('router-nuevo');
	});
});
