import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {preparePassword} from '../src/lib/sayo/password';

test('password preparation supports US ANSI modifiers and symbols without adding Enter', () => {
	const strokes = preparePassword('aA0!@_{}\\|');
	assert.deepEqual(strokes.slice(0, 5), [
		{usage: 4, modifiers: 0},
		{usage: 4, modifiers: 2},
		{usage: 39, modifiers: 0},
		{usage: 30, modifiers: 2},
		{usage: 31, modifiers: 2}
	]);
	assert.equal(strokes.length, 10);
	assert.ok(strokes.every(stroke => stroke.usage !== 40));
});

test('unsupported text is rejected without including its contents in the error', () => {
	for (const text of ['', 'dummy\ntext', 'ñ', 'a'.repeat(65)]) {
		assert.throws(() => preparePassword(text));
	}
	try {
		preparePassword('dummy-secret-ñ');
		assert.fail('Expected unsupported text');
	} catch (error) {
		assert.ok(error instanceof Error);
		assert.ok(!error.message.includes('dummy-secret'));
	}
});
