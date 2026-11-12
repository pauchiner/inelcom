import {describe, expect, test} from 'bun:test';
import {built} from './support';

describe('buildKnowledge (datos semilla)', () => {
	test('publica las 78 entradas', () => {
		expect(built.bundle.entries).toHaveLength(78);
	});

	test('cuenta los tipos', () => {
		expect(built.manifest.types).toEqual({
			project: 4,
			software: 1,
			hardware: 70,
			network: 3
		});
	});

	test('genera una versión estable', () => {
		expect(built.bundle.version).toMatch(/^[a-f0-9]{12}$/);
	});

	test('conecta las relaciones inversas', () => {
		const orj3 = built.bundle.entries.find(entry => entry.id === 'orj3');

		expect(orj3?.relatedBy).toContain('lliurex');
	});

	test('traduce los enlaces wiki del cuerpo', () => {
		const lliurex = built.bundle.entries.find(entry => entry.id === 'lliurex');

		expect(lliurex?.body).toContain('knowledge://entry/orj3');
	});

	test('no emite avisos con los datos semilla', () => {
		expect(built.warnings).toEqual([]);
	});
});
