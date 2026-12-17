import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {
	discoverKeys,
	positionedKeys,
	type SayoKey
} from '../src/lib/sayo/discovery';
import {
	decodeKeyLayout,
	decodeReply,
	encodeCommand,
	SayoStatusError
} from '../src/lib/sayo/protocol';

test('discovers a total only after the device explicitly ends the list', async () => {
	const requests: number[] = [];
	const result = await discoverKeys(async index => {
		requests.push(index);
		return index === 5 ? null : {index, geometry: null};
	});
	assert.equal(result.complete, true);
	assert.equal(result.keys.length, 5);
	assert.deepEqual(requests, [0, 1, 2, 3, 4, 5]);
});

test('timeouts, malformed replies and repeated indices cannot produce a confirmed count', async () => {
	const result = await discoverKeys(async index => {
		if (index === 2) {
			throw new Error('USB timeout');
		}
		return {index, geometry: null};
	});
	assert.equal(result.complete, false);
	assert.equal(result.keys.length, 2);
	assert.equal(result.message, 'USB timeout');
	const repeated = await discoverKeys(async () => ({index: 0, geometry: null}));
	assert.equal(repeated.complete, false);
	assert.equal(repeated.keys.length, 1);
});

test('enumeration is bounded even if the device never signals the end', async () => {
	const result = await discoverKeys(async index => ({index, geometry: null}));
	assert.equal(result.complete, false);
	assert.equal(result.keys.length, 64);
});

test('layout decoding preserves little-endian coordinates, dimensions and key identity', () => {
	const bytes = new Uint8Array(22);
	bytes[1] = 3;
	bytes[3] = 1;
	const view = new DataView(bytes.buffer);
	view.setUint16(4, 300, true);
	view.setUint16(6, 600, true);
	view.setUint16(10, 200, true);
	view.setUint16(12, 100, true);
	assert.deepEqual(decodeKeyLayout(Array.from(bytes), 3), {
		index: 3,
		type: 1,
		x: 300,
		y: 600,
		width: 200,
		height: 100
	});
	assert.throws(() => decodeKeyLayout(Array.from(bytes), 2));
	assert.throws(() => decodeKeyLayout(Array.from(bytes.slice(0, 15)), 3));
	assert.throws(() => decodeKeyLayout(Array.from(bytes.slice(0, 17)), 3));
});

test('mockup normalizes physical geometry and falls back for absent or overlapping geometry', () => {
	const keys: SayoKey[] = [
		{index: 0, geometry: {x: 100, y: 200, width: 50, height: 50}},
		{index: 1, geometry: {x: 150, y: 200, width: 50, height: 50}}
	];
	const layout = positionedKeys(keys);
	assert.ok(layout);
	assert.equal(layout.width, 100);
	assert.deepEqual(layout.keys[1], {
		index: 1,
		left: 50,
		top: 0,
		width: 50,
		height: 100
	});
	assert.equal(positionedKeys([{index: 0, geometry: null}]), null);
	assert.equal(
		positionedKeys([
			...keys,
			{index: 2, geometry: {x: 125, y: 200, width: 50, height: 50}}
		]),
		null
	);
	assert.equal(positionedKeys([]), null);
});

test('device errors retain a typed status so discovery can distinguish end-of-range from failure', () => {
	try {
		decodeReply(new DataView(encodeCommand(255, []).buffer), false);
		assert.fail('Expected a device error');
	} catch (error) {
		assert.ok(error instanceof SayoStatusError);
		assert.equal(error.status, 255);
	}
});

function capturedLayoutReply() {
	const bytes = Uint8Array.from(
		'00 2e 00 00 01 00 e2 04 e2 04 00 00 08 07 08 07 64 00 08 00 05 28 02 00 08 00 0a 28 02 00 08 00 16 2b 02 00 00 00 00 00 00 00 00 00 00 00 00 00 18 00 00 00 00 00 00 00 00 00 00 00 00 00 00'
			.split(' ')
			.map(byte => Number.parseInt(byte, 16))
	);
	return new DataView(bytes.buffer);
}

test('captured layout reply produces a usable key with experimental checksum policy', async () => {
	const reply = decodeReply(capturedLayoutReply(), true, 22);
	assert.equal(reply.checksumVerified, false);
	const key = decodeKeyLayout(reply.payload, 0);
	assert.deepEqual(key, {
		index: 0,
		type: 0,
		x: 1250,
		y: 1250,
		width: 1800,
		height: 1800
	});
	const result = await discoverKeys(async index =>
		index === 0
			? {
					index,
					geometry: {x: key.x, y: key.y, width: key.width, height: key.height}
				}
			: null
	);
	assert.equal(result.complete, true);
	assert.equal(result.keys.length, 1);
	assert.ok(positionedKeys(result.keys));
	assert.throws(() => decodeKeyLayout(reply.payload, 1));
});

test('layout checksum compatibility remains limited to the identified profile and layout command', () => {
	assert.throws(
		() => decodeReply(capturedLayoutReply(), false, 22),
		/Checksum/
	);
	assert.throws(() => decodeReply(capturedLayoutReply(), true, 16), /Checksum/);
	assert.throws(() => decodeReply(capturedLayoutReply(), true, 6), /Checksum/);
	const corrupt = capturedLayoutReply();
	corrupt.setUint8(62, 1);
	assert.throws(() => decodeReply(corrupt, true, 22), /Checksum/);
	const truncated = capturedLayoutReply();
	assert.throws(
		() => decodeReply(new DataView(truncated.buffer, 0, 49), true, 22),
		/Checksum/
	);
	const rejected = capturedLayoutReply();
	rejected.setUint8(0, 255);
	assert.throws(() => decodeReply(rejected, true, 22), SayoStatusError);
});
