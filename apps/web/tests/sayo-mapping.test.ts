import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {
	decodeActions,
	shortcutFromCode,
	createMappingWriter,
	replaceShortcut
} from '../src/lib/sayo/mapping';

test('action reads retain all five slots, unknown modes and reserved fields without altering the snapshot', () => {
	const payload = [
		0, 0, 1, 0, 226, 4, 226, 4, 0, 0, 8, 7, 8, 7, 100, 0, 8, 0, 5, 40, 2, 0, 8,
		0, 10, 40, 2, 0, 8, 0, 22, 43, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0
	];
	const mapping = decodeActions(payload, 0);
	assert.equal(mapping.actions.length, 5);
	assert.deepEqual(mapping.actions[0], {
		slot: 0,
		mode: 8,
		reserved: 0,
		values: [5, 40, 2, 0]
	});
	assert.deepEqual(mapping.snapshot, payload);
	payload[16] = 255;
	assert.equal(mapping.snapshot[16], 8);
	assert.throws(() => decodeActions(payload, 1));
	assert.throws(() => decodeActions(payload.slice(0, 20), 0));
});

test('shortcut capture produces physical HID usages and modifier combinations, not text', () => {
	assert.deepEqual(
		shortcutFromCode('KeyC', {
			control: true,
			shift: false,
			alt: false,
			meta: false
		}),
		{usage: 6, modifiers: 1, label: 'Ctrl + C'}
	);
	assert.deepEqual(
		shortcutFromCode('KeyV', {
			control: false,
			shift: true,
			alt: true,
			meta: true
		}),
		{usage: 25, modifiers: 14, label: 'Shift + Alt + Meta + V'}
	);
	assert.equal(
		shortcutFromCode('Digit0', {
			control: false,
			shift: false,
			alt: false,
			meta: false
		}).usage,
		39
	);
	assert.equal(
		shortcutFromCode('F12', {
			control: false,
			shift: false,
			alt: false,
			meta: false
		}).usage,
		69
	);
	assert.throws(() =>
		shortcutFromCode('Unknown', {
			control: false,
			shift: false,
			alt: false,
			meta: false
		})
	);
});

function originalMapping() {
	const payload = new Array<number>(46).fill(0);
	payload[2] = 1;
	payload[16] = 8;
	payload[18] = 5;
	payload[19] = 40;
	payload[20] = 2;
	payload[22] = 99;
	return payload;
}

test('shortcut writes preserve other slots and geometry and verify readback before reporting success', async () => {
	const original = originalMapping();
	let device = [...original];
	const writes: number[][] = [];
	const writer = createMappingWriter({
		read: async () => [...device],
		write: async (_index, payload) => {
			writes.push([...payload]);
			device = [...payload];
			device[0] = 0;
		}
	});
	const shortcut = {usage: 6, modifiers: 1, label: 'Ctrl + C'};
	const result = await writer.apply(0, 0, original, shortcut);
	assert.equal(writes[0]?.[0], 1);
	assert.deepEqual(result.snapshot.slice(22), original.slice(22));
	assert.equal(result.actions[0]?.values[0], 1);
	assert.equal(result.actions[0]?.values[1], 6);
	assert.equal(result.actions[0]?.values[2], 2);
	await writer.restore(0);
	assert.deepEqual(device, original);
});

test('mapping writer rejects conflicts and unknown modes before writing', async () => {
	const original = originalMapping();
	const changed = [...original];
	changed[19] = 9;
	let writes = 0;
	const writer = createMappingWriter({
		read: async () => changed,
		write: async () => {
			writes++;
		}
	});
	await assert.rejects(
		writer.apply(0, 0, original, {usage: 4, modifiers: 0, label: 'A'}),
		/cambió/
	);
	assert.equal(writes, 0);
	assert.throws(
		() => replaceShortcut(original, 0, 1, {usage: 4, modifiers: 0, label: 'A'}),
		/tipo 8/
	);
});

test('failed readback never reports success and original remains restorable', async () => {
	const original = originalMapping();
	const writer = createMappingWriter({
		read: async () => [...original],
		write: async () => undefined
	});
	await assert.rejects(
		writer.apply(0, 0, original, {usage: 4, modifiers: 0, label: 'A'}),
		/No se pudo verificar/
	);
	assert.deepEqual((await writer.restore(0)).snapshot, original);
});
