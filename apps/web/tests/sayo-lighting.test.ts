import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {
	decodeLighting,
	decodeReply,
	encodeCommand,
	keyReadPayload,
	SayoStatusError
} from '../src/lib/sayo/protocol';
import {readCurrentColors} from '../src/lib/sayo/lighting';
import {discoverKeys} from '../src/lib/sayo/discovery';

test('captured end-of-layout marker completes discovery for the known profile', async () => {
	const bytes = new Uint8Array(63);
	bytes.set([255, 0, 24]);
	const data = new DataView(bytes.buffer);
	assert.throws(() => decodeReply(data, true, 22), SayoStatusError);
	assert.throws(() => decodeReply(data, false, 22), /Checksum/);
	assert.throws(() => decodeReply(data, true, 16), /Checksum/);
	const result = await discoverKeys(async index => {
		if (index === 0) {
			return {index, geometry: null};
		}
		try {
			decodeReply(data, true, 22);
			assert.fail('Expected end marker');
		} catch (error) {
			if (error instanceof SayoStatusError && error.status === 255) {
				return null;
			}
			throw error;
		}
	});
	assert.equal(result.complete, true);
	assert.equal(result.keys.length, 1);
	bytes[62] = 1;
	assert.throws(() => decodeReply(data, true, 22), /Checksum/);
});

test('lighting read sends pattern zero and decodes modern RGB offsets without writes', () => {
	assert.deepEqual(
		Array.from(encodeCommand(16, keyReadPayload(2)).slice(0, 5)),
		[16, 2, 0, 2, 22]
	);
	assert.deepEqual(decodeLighting([0, 2, 0, 0, 0, 0, 0, 128, 255], 2), {
		index: 2,
		effect: 0,
		color: '#0080ff'
	});
	assert.equal(decodeLighting([0, 0, 0, 0, 0, 0, 0, 0, 0], 0).color, '#000000');
	assert.equal(decodeLighting([0, 0, 1, 0, 0, 0, 255, 0, 0], 0).color, null);
	assert.throws(() => decodeLighting([0, 1, 0, 0, 0, 0, 1, 2, 3], 0));
	assert.throws(() => decodeLighting([1, 0, 0, 0, 0, 0, 1, 2, 3], 0));
	assert.throws(() => decodeLighting([0, 0], 0));
});

test('connection color loading reads in sequence and retains black as a known color', async () => {
	const indices: number[] = [];
	const result = await readCurrentColors([0, 1, 2], async index => {
		indices.push(index);
		return {
			effect: index === 2 ? 1 : 0,
			color: index === 0 ? '#000000' : index === 1 ? '#ff0080' : null
		};
	});
	assert.deepEqual(indices, [0, 1, 2]);
	assert.deepEqual(result.colors, {0: '#000000', 1: '#ff0080'});
	assert.deepEqual(result.effects, {0: 0, 1: 0, 2: 1});
	assert.equal(result.error, '');
});

test('failed read preserves successful colors and stops further requests', async () => {
	const indices: number[] = [];
	const result = await readCurrentColors([0, 1, 2], async index => {
		indices.push(index);
		if (index === 1) {
			throw new Error('Unexpected reply RX: ff');
		}
		return {color: '#102030', effect: 0};
	});
	assert.deepEqual(indices, [0, 1]);
	assert.deepEqual(result.colors, {0: '#102030'});
	assert.match(result.error, /RX: \[redacted\]/);
	const colors: Record<number, string> = result.colors;
	assert.equal(colors[1], undefined);
});
