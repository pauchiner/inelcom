import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {SayoControls} from '../src/components/sayo-controls';

test('disconnected editor clearly identifies its preview and cannot write to hardware', () => {
	const markup = renderToStaticMarkup(
		createElement(SayoControls, {session: null})
	);
	assert.match(markup, /Vista previa/);
	assert.match(markup, /12 teclas de ejemplo/);
	assert.equal((markup.match(/Seleccionar tecla [0-9]+/g) ?? []).length, 12);
	assert.match(markup, /Distribución de teclas/);
	assert.match(markup, /Conecta para editar el color/);
	assert.doesNotMatch(markup, /Detectando teclas/);
	assert.doesNotMatch(markup, /Workday|Gaming|Nuevo perfil|Demo guardada/);
	const buttons = markup.match(/<button[^>]*>/g) ?? [];
	assert.ok(buttons.length > 8);
	assert.ok(buttons.every(button => button.includes('disabled')));
});

test('adaptive keypad keeps all keys accessible and preserves device reading order without a wide canvas', async () => {
	const {SayoKeyGrid} = await import('../src/components/sayo-key-grid');
	const keys = [
		{index: 2, geometry: {x: 9000, y: 4000, width: 2000, height: 2000}},
		{index: 1, geometry: {x: 9000, y: 0, width: 2000, height: 2000}},
		{index: 0, geometry: {x: 0, y: 0, width: 2000, height: 2000}}
	];
	const markup = renderToStaticMarkup(
		createElement(SayoKeyGrid, {
			keys,
			renderKey: key =>
				createElement('button', {type: 'button'}, `K${key.index + 1}`)
		})
	);
	assert.equal((markup.match(/<button/g) ?? []).length, 3);
	assert.ok(markup.indexOf('K1') < markup.indexOf('K2'));
	assert.ok(markup.indexOf('K2') < markup.indexOf('K3'));
	assert.match(markup, /minmax\(min\(100%/);
	assert.doesNotMatch(markup, /overflow-auto|min-width:|position:absolute/);
	assert.equal(keys[0]?.index, 2);
});

test('twelve-key keyboard always uses six columns for exactly two rows without a fixed canvas width', async () => {
	const {SayoKeyGrid} = await import('../src/components/sayo-key-grid');
	const markup = renderToStaticMarkup(
		createElement(SayoKeyGrid, {
			keys: Array.from({length: 12}, (_, index) => ({index, geometry: null})),
			renderKey: key =>
				createElement('button', {type: 'button'}, `K${key.index + 1}`)
		})
	);
	assert.equal((markup.match(/<button/g) ?? []).length, 12);
	assert.match(markup, /repeat\(6, minmax\(0, 1fr\)\)/);
	assert.doesNotMatch(markup, /overflow-auto|min-width:|rounded-xl/);
});
