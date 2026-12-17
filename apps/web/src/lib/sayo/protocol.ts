// Sayo_CLI o2_protocol.cpp: report ID participates in the checksum, but
// WebHID passes it separately from the 63-byte report body.
export function encodeIdentification(): Uint8Array<ArrayBuffer> {
	const body = new Uint8Array(63);
	body[2] = 2;
	return body;
}

export function decodeIdentification(data: DataView, productId?: number) {
	if (data.byteLength < 3) {
		throw new Error('Respuesta Sayo incompleta.');
	}
	const status = data.getUint8(0);
	const length = data.getUint8(1);
	if (length > 60 || data.byteLength < length + 3) {
		throw new Error('Longitud de respuesta Sayo inválida.');
	}
	let checksum = 2;
	for (let index = 0; index < length + 2; index++) {
		checksum = (checksum + data.getUint8(index)) & 255;
	}
	const checksumVerified = checksum === data.getUint8(length + 2);
	// Captured on USB 8089:000b, firmware 0x089a, model 0x0005:
	// identification succeeds but the checksum and remaining padding are zero.
	// Keep this exception restricted to that observed identification format.
	const observedUncheckedReply =
		productId === 0x000b &&
		status === 0 &&
		length === 22 &&
		data.byteLength === 63 &&
		data.getUint16(2) === 0x089a &&
		data.getUint16(4) === 0x0005 &&
		Array.from({length: data.byteLength - length - 2}, (_, index) =>
			data.getUint8(length + 2 + index)
		).every(byte => byte === 0);
	if (!checksumVerified && !observedUncheckedReply) {
		const raw = Array.from(
			new Uint8Array(data.buffer, data.byteOffset, data.byteLength),
			byte => byte.toString(16).padStart(2, '0')
		).join(' ');
		throw new Error(
			`Checksum Sayo inválido: esperado ${checksum.toString(16)}, recibido ${data.getUint8(length + 2).toString(16)}. RX: ${raw}`
		);
	}
	if (status !== 0) {
		throw new Error(
			`El dispositivo rechazó la identificación (estado ${status}).`
		);
	}
	if (length < 2) {
		throw new Error('La respuesta no contiene la versión del firmware.');
	}
	return {
		checksumVerified,
		firmware: data.getUint16(2),
		model: length >= 4 ? data.getUint16(4) : null,
		support: Array.from({length: Math.max(0, length - 8)}, (_, index) =>
			data.getUint8(10 + index)
		),
		raw: Array.from(
			new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
		)
	};
}

// https://github.com/Sayobot/Sayo_CLI/blob/main/o2_protocol.cpp
// Official Sayo_CLI framing; payload is at most 60 bytes.
export function encodeCommand(
	command: number,
	payload: number[]
): Uint8Array<ArrayBuffer> {
	if (
		![command, ...payload].every(
			value => Number.isInteger(value) && value >= 0 && value <= 255
		) ||
		payload.length > 60
	) {
		throw new Error('Comando o datos Sayo inválidos.');
	}
	const body = new Uint8Array(63);
	body[0] = command;
	body[1] = payload.length;
	body.set(payload, 2);
	body[payload.length + 2] = [2, command, payload.length, ...payload].reduce(
		(sum, byte) => (sum + byte) & 255,
		0
	);
	return body;
}

// The captured firmware omits the identification checksum. Experimental command
// replies may do the same; only enable this policy for the identified tuple.
export function decodeReply(
	data: DataView,
	allowUnchecked: boolean,
	command?: number
) {
	const raw = Array.from(
		new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
	);
	const hex = raw.map(byte => byte.toString(16).padStart(2, '0')).join(' ');
	if (data.byteLength < 3) {
		throw new Error(`Respuesta incompleta. RX: ${hex}`);
	}
	const length = data.getUint8(1);
	if (length > 60 || data.byteLength < length + 3) {
		throw new Error(`Longitud inválida. RX: ${hex}`);
	}
	const checksum = raw
		.slice(0, length + 2)
		.reduce((sum, byte) => (sum + byte) & 255, 2);
	const checksumVerified = checksum === data.getUint8(length + 2);
	// Captured 8089:000b / 0x089a lighting response: 52-byte payload
	// followed by 0x1c, which is not the additive checksum (0xac).
	// The LED change was verified on hardware. Retain this byte without
	// claiming verification; scope the exception to lighting on this profile.
	const uncheckedLightingReply =
		command === 0x10 &&
		length === 52 &&
		data.byteLength === 63 &&
		raw.slice(length + 3).every(byte => byte === 0);
	// Captured layout reply on the same firmware: 46 payload bytes followed
	// by 0x18 rather than an additive checksum. decodeKeyLayout separately
	// validates record shape and requested index before discovery uses it.
	const uncheckedLayoutReply =
		command === 0x16 &&
		length === 46 &&
		data.byteLength === 63 &&
		raw.slice(length + 3).every(byte => byte === 0);
	// Captured end-of-layout marker on this firmware (ff 00 18 + zeros).
	const uncheckedLayoutEnd =
		command === 0x16 &&
		data.byteLength === 63 &&
		raw[0] === 255 &&
		length === 0 &&
		raw[2] === 0x18 &&
		raw.slice(3).every(byte => byte === 0);

	if (
		!checksumVerified &&
		!(
			allowUnchecked &&
			(uncheckedLightingReply || uncheckedLayoutReply || uncheckedLayoutEnd)
		)
	) {
		throw new Error(`Checksum inválido. RX: ${hex}`);
	}
	if (data.getUint8(0) !== 0) {
		throw new SayoStatusError(data.getUint8(0), raw);
	}
	return {payload: raw.slice(2, length + 2), checksumVerified, raw};
}

export function keyReadPayload(index: number) {
	if (!Number.isInteger(index) || index < 0 || index > 255) {
		throw new Error('Índice de tecla inválido.');
	}
	return [0, index];
}

export function lightingPayload(index: number, color: string) {
	if (
		!Number.isInteger(index) ||
		index < 0 ||
		index > 255 ||
		!/^#[0-9a-f]{6}$/i.test(color)
	) {
		throw new Error('Índice LED o color inválido.');
	}
	// https://github.com/TravinDSO/sayodevice-1x5p#the-protocol
	// Experimental modern 0x10 layout; RGB starts at offset 6.
	return [
		1,
		index,
		0,
		0,
		0,
		0,
		...[1, 3, 5].map(offset =>
			Number.parseInt(color.slice(offset, offset + 2), 16)
		)
	];
}

export function decodeKey(payload: number[], index: number) {
	if (payload.length < 8 || payload[0] !== 0 || payload[1] !== index) {
		throw new Error('La respuesta no contiene la asignación solicitada.');
	}
	return {index, type: payload[2], values: payload.slice(4, 8)};
}

export class SayoStatusError extends Error {
	constructor(
		public readonly status: number,
		public readonly raw: number[]
	) {
		super(
			`Sayo rechazó la operación (estado 0x${status.toString(16)}). RX: ${raw.map(byte => byte.toString(16).padStart(2, '0')).join(' ')}`
		);
	}
}

export function decodeKeyLayout(payload: number[], index: number) {
	if (
		payload.length < 16 ||
		(payload.length - 16) % 6 !== 0 ||
		payload[0] !== 0 ||
		payload[1] !== index
	) {
		throw new Error(
			`Distribución de tecla inválida (${index}). Datos: ${payload.join(' ')}`
		);
	}
	const bytes = Uint8Array.from(payload);
	const view = new DataView(bytes.buffer);
	return {
		index,
		type: view.getUint8(3),
		x: view.getUint16(4, true),
		y: view.getUint16(6, true),
		width: view.getUint16(10, true),
		height: view.getUint16(12, true)
	};
}

// Modern lighting uses the same read selector as layout/key reads (pattern 0).
// Validate identity before interpreting RGB; animated effects have no single
// current color, so keep their effect code rather than inventing a swatch.
export function decodeLighting(payload: number[], index: number) {
	if (payload.length < 9 || payload[0] !== 0 || payload[1] !== index) {
		throw new Error(
			`Respuesta de iluminación inválida para LED ${index}. Datos: ${payload.map(byte => byte.toString(16).padStart(2, '0')).join(' ')}`
		);
	}
	const effect = (payload[2] ?? 0) & 63;
	return {
		index,
		effect,
		color:
			effect === 0
				? `#${payload
						.slice(6, 9)
						.map(byte => byte.toString(16).padStart(2, '0'))
						.join('')}`
				: null
	};
}
