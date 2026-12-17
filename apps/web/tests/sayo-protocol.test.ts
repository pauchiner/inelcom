import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {
	decodeIdentification,
	encodeIdentification
} from '../src/lib/sayo/protocol';

function reply(status: number, payload: number[]) {
	const bytes = Uint8Array.from([status, payload.length, ...payload, 0]);
	bytes[bytes.length - 1] = bytes
		.slice(0, -1)
		.reduce((sum, byte) => (sum + byte) & 255, 2);
	return new DataView(bytes.buffer);
}

test('identification uses the CLI probe with report ID passed separately', () => {
	const body = encodeIdentification();
	assert.equal(body.length, 63);
	assert.deepEqual(Array.from(body.slice(0, 4)), [0, 0, 2, 0]);
});

test('decodes big-endian firmware, model, and support bytes', () => {
	const result = decodeIdentification(reply(0, [1, 2, 0, 8, 0, 0, 0, 0, 6, 7]));
	assert.equal(result.firmware, 258);
	assert.equal(result.model, 8);
	assert.deepEqual(result.support, [6, 7]);
});

test('accepts older firmware without model or support list', () => {
	assert.equal(decodeIdentification(reply(0, [0, 1])).model, null);
});

test('rejects truncation, corrupt checksums, device errors, and invalid lengths', () => {
	assert.throws(() => decodeIdentification(new DataView(new ArrayBuffer(1))));
	const corrupt = reply(0, [1, 2]);
	corrupt.setUint8(2, 5);
	assert.throws(() => decodeIdentification(corrupt), /Checksum/);
	assert.throws(() => decodeIdentification(reply(2, [])), /estado 2/);
	assert.throws(() => decodeIdentification(reply(0, [])), /firmware/);
	assert.throws(
		() =>
			decodeIdentification(new DataView(Uint8Array.from([0, 61, 0]).buffer)),
		/Longitud/
	);
});

test('checksum errors retain the received packet for hardware diagnostics', () => {
	const corrupt = reply(0, [1, 2]);
	corrupt.setUint8(2, 5);
	assert.throws(() => decodeIdentification(corrupt), /RX: 00 02 05 02 07/);
});

function capturedReply() {
	const bytes = new Uint8Array(63);
	bytes.set([
		0x00, 0x16, 0x08, 0x9a, 0x00, 0x05, 0xf0, 0x52, 0xf0, 0x00, 0x04, 0x06,
		0x08, 0x0b, 0x0c, 0x10, 0x11, 0x16, 0xf0, 0xf1, 0xf8, 0xfc, 0xfe, 0xff
	]);
	return new DataView(bytes.buffer);
}

test('identifies the captured 8089:000b reply without claiming checksum verification', () => {
	const result = decodeIdentification(capturedReply(), 0x000b);
	assert.equal(result.firmware, 0x089a);
	assert.equal(result.model, 5);
	assert.equal(result.checksumVerified, false);
	assert.deepEqual(
		result.support,
		[4, 6, 8, 11, 12, 16, 17, 22, 240, 241, 248, 252, 254, 255]
	);
});

test('unchecked reply exception does not apply to other products, firmware, or malformed packets', () => {
	assert.throws(() => decodeIdentification(capturedReply()), /Checksum/);
	assert.throws(
		() => decodeIdentification(capturedReply(), 0x000c),
		/Checksum/
	);
	const differentFirmware = capturedReply();
	differentFirmware.setUint8(3, 0x99);
	assert.throws(
		() => decodeIdentification(differentFirmware, 0x000b),
		/Checksum/
	);
	const corrupt = capturedReply();
	corrupt.setUint8(24, 1);
	assert.throws(() => decodeIdentification(corrupt, 0x000b), /Checksum/);
	const truncated = capturedReply();
	assert.throws(
		() => decodeIdentification(new DataView(truncated.buffer, 0, 25), 0x000b),
		/Checksum/
	);
});

test('normal replies still report successful checksum validation', () => {
	assert.equal(decodeIdentification(reply(0, [1, 2])).checksumVerified, true);
});
