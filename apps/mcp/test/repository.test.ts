import {describe, expect, test} from 'bun:test';
import {repository} from './support';

describe('repository (datos semilla)', () => {
	test('resuelve por id exacto', () => {
		expect(repository.get('orj3')?.id).toBe('orj3');
		expect(repository.get('ORJ3')?.id).toBe('orj3');
	});

	test('ignora espacios alrededor del término', () => {
		expect(repository.get('  ORJ3  ')?.id).toBe('orj3');
	});

	test('resuelve por alias sin distinguir mayúsculas', () => {
		expect(repository.get('lliurex')?.id).toBe('lliurex');
		expect(repository.get('LliureX')?.id).toBe('lliurex');
	});

	test('devuelve undefined para un término desconocido', () => {
		expect(repository.get('no-existe')).toBeUndefined();
	});

	test('lista solo las entradas publicadas por defecto', () => {
		const hardware = repository.list({type: 'hardware'});

		expect(hardware).toHaveLength(70);
		expect(hardware.every(entry => entry.type === 'hardware')).toBe(true);
		expect(hardware.map(entry => entry.title)).toEqual(
			[...hardware.map(entry => entry.title)].sort((left, right) =>
				left.localeCompare(right, 'es')
			)
		);
	});

	test('filtra por etiqueta', () => {
		const switches = repository.list({tag: 'switch'});

		expect(switches.map(entry => entry.id).sort()).toEqual([
			'swj1',
			'swj2',
			'swj3'
		]);
	});
});
