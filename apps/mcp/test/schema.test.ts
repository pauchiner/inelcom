import {describe, expect, test} from 'bun:test';
import {knowledgeFrontmatterSchema} from '../src/core/schema';

const validFrontmatter = {
	id: 'orj3',
	title: 'ORJ3',
	type: 'hardware',
	summary: 'Ordenador de sobremesa de la familia ORJ.',
	updated: '2026-11-10',
	owner: 'SAI'
};

describe('knowledgeFrontmatterSchema', () => {
	test('normaliza fechas YAML a ISO YYYY-MM-DD', () => {
		const parsed = knowledgeFrontmatterSchema.parse({
			...validFrontmatter,
			updated: new Date('2026-11-10T00:00:00.000Z'),
			review_by: new Date('2027-06-30T00:00:00.000Z')
		});

		expect(parsed.updated).toBe('2026-11-10');
		expect(parsed.review_by).toBe('2027-06-30');
	});

	test('aplica los valores por defecto', () => {
		const parsed = knowledgeFrontmatterSchema.parse(validFrontmatter);

		expect(parsed.status).toBe('active');
		expect(parsed.aliases).toEqual([]);
		expect(parsed.tags).toEqual([]);
		expect(parsed.visibility).toBe('internal');
	});

	test('rechaza fechas inválidas', () => {
		expect(
			knowledgeFrontmatterSchema.safeParse({
				...validFrontmatter,
				updated: '2026-02-31'
			}).success
		).toBe(false);
	});

	test('rechaza ids que no son kebab-case', () => {
		expect(
			knowledgeFrontmatterSchema.safeParse({
				...validFrontmatter,
				id: 'ORJ 3'
			}).success
		).toBe(false);
	});

	test('rechaza tipos desconocidos', () => {
		expect(
			knowledgeFrontmatterSchema.safeParse({
				...validFrontmatter,
				type: 'inventario'
			}).success
		).toBe(false);
	});
});
