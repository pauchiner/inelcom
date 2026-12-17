import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {
	decodeKey,
	decodeReply,
	encodeCommand,
	keyReadPayload,
	lightingPayload
} from '../src/lib/sayo/protocol';
import {
	createTransport,
	type SayoTransportDevice
} from '../src/lib/sayo/transport';

test('key read command is read-only and contains the index and report-ID checksum', () => {
	const packet = encodeCommand(6, keyReadPayload(2));
	assert.deepEqual(Array.from(packet.slice(0, 5)), [6, 2, 0, 2, 12]);
	const reply = decodeReply(
		new DataView(encodeCommand(0, [0, 2, 1, 0, 4, 0, 0, 0]).buffer),
		false
	);
	assert.deepEqual(decodeKey(reply.payload, 2), {
		index: 2,
		type: 1,
		values: [4, 0, 0, 0]
	});
	assert.throws(() => decodeKey(reply.payload, 3));
	assert.throws(() => decodeKey([0, 2], 2));
});

test('modern lighting keeps RGB at offsets 6-8 and preserves leading zero channels', () => {
	assert.deepEqual(
		lightingPayload(0, '#0080ff'),
		[1, 0, 0, 0, 0, 0, 0, 128, 255]
	);
	assert.equal(encodeCommand(16, lightingPayload(0, '#0080ff'))[0], 16);
	for (const index of [-1, 256, 1.5, Number.NaN]) {
		assert.throws(() => keyReadPayload(index));
		assert.throws(() => lightingPayload(index, '#000000'));
	}
	assert.throws(() => lightingPayload(0, 'red'));
	assert.throws(() => encodeCommand(256, []));
	assert.throws(() => encodeCommand(6, Array(61).fill(0)));
});

test('unchecked command replies require an exact command policy; status errors remain errors', () => {
	const bytes = encodeCommand(0, [0, 0, 1, 0, 4, 0, 0, 0]);
	bytes[10] = 0;
	assert.throws(
		() => decodeReply(new DataView(bytes.buffer), true),
		/Checksum/
	);
	assert.throws(
		() => decodeReply(new DataView(bytes.buffer), false),
		/Checksum/
	);
	bytes[62] = 3;
	assert.throws(
		() => decodeReply(new DataView(bytes.buffer), true),
		/Checksum/
	);
	assert.throws(
		() => decodeReply(new DataView(encodeCommand(255, []).buffer), true),
		/estado 0xff/
	);
});

function fakeDevice() {
	const listeners = new Set<
		(event: {reportId: number; data: DataView}) => void
	>();
	const sent: Uint8Array[] = [];
	const device: SayoTransportDevice = {
		sendReport: async (id, bytes) => {
			assert.equal(id, 2);
			sent.push(bytes);
		},
		addEventListener: (_, listener) => {
			listeners.add(listener);
		},
		removeEventListener: (_, listener) => {
			listeners.delete(listener);
		}
	};
	const emit = (id = 2) => {
		for (const listener of listeners) {
			listener({reportId: id, data: new DataView(encodeCommand(0, []).buffer)});
		}
	};
	return {device, sent, listeners, emit};
}

test('transport filters reports, rejects overlapping requests, and removes listeners', async () => {
	const fake = fakeDevice();
	const transport = createTransport(fake.device);
	const response = transport.request(6, [0, 0]);
	await assert.rejects(transport.request(16, []), /en curso/);
	fake.emit(33);
	assert.equal(fake.listeners.size, 1);
	fake.emit();
	await response;
	assert.equal(fake.listeners.size, 0);
	assert.equal(fake.sent.length, 1);
	transport.dispose();
	await assert.rejects(transport.request(0), /cerrada/);
});

test('timeout invalidates transport so late replies cannot satisfy another command', async () => {
	const fake = fakeDevice();
	const transport = createTransport(fake.device, 5);
	await assert.rejects(transport.request(6, [0, 0]), /no respondió/);
	assert.equal(fake.listeners.size, 0);
	fake.emit();
	await assert.rejects(transport.request(0), /cerrada/);
});

test('disconnect cancels pending requests and send failures clean up', async () => {
	const fake = fakeDevice();
	const transport = createTransport(fake.device);
	const response = transport.request(0);
	transport.dispose();
	await assert.rejects(response, /cerrada/);
	assert.equal(fake.listeners.size, 0);
	const failing = createTransport({
		...fake.device,
		sendReport: async () => {
			throw new Error('USB failure');
		}
	});
	await assert.rejects(failing.request(0), /USB failure/);
	assert.equal(fake.listeners.size, 0);
	await assert.rejects(failing.request(0), /cerrada/);
});

test('captured working lighting response is accepted only by the experimental lighting policy', () => {
	const bytes = Uint8Array.from(
		'00 34 00 00 00 00 00 00 fb 0e a4 c9 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 1c 00 00 00 00 00 00 00 00'
			.split(' ')
			.map(byte => Number.parseInt(byte, 16))
	);
	const data = new DataView(bytes.buffer);
	const result = decodeReply(data, true, 16);
	assert.equal(result.checksumVerified, false);
	assert.equal(result.payload.length, 52);
	assert.deepEqual(result.raw, Array.from(bytes));
	assert.throws(() => decodeReply(data, false, 16), /Checksum/);
	assert.throws(() => decodeReply(data, true, 6), /Checksum/);
	assert.throws(() => decodeReply(data, true), /Checksum/);
	bytes[0] = 255;
	assert.throws(() => decodeReply(data, true, 16), /estado 0xff/);
	bytes[0] = 0;
	bytes[62] = 1;
	assert.throws(() => decodeReply(data, true, 16), /Checksum/);
	bytes[62] = 0;
	assert.throws(
		() => decodeReply(new DataView(bytes.buffer, 0, 55), true, 16),
		/Checksum/
	);
});
