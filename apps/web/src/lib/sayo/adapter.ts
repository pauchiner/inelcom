import {
	decodeIdentification,
	decodeReply,
	decodeKey,
	decodeKeyLayout,
	decodeLighting,
	SayoStatusError,
	keyReadPayload,
	lightingPayload
} from './protocol';
import {createTransport} from './transport';
import {decodeActions, createMappingWriter} from './mapping';
import {readCurrentColors} from './lighting';
import {discoverKeys, type SayoDiscovery} from './discovery';

type Report = {
	reportId: number;
	items: {reportSize: number; reportCount: number}[];
};
type Collection = {
	usagePage: number;
	inputReports: Report[];
	outputReports: Report[];
	children: Collection[];
};
type InputReport = {reportId: number; data: DataView};
type Device = {
	vendorId: number;
	productId: number;
	productName: string;
	collections: Collection[];
	open(): Promise<void>;
	close(): Promise<void>;
	sendReport(id: number, body: Uint8Array<ArrayBuffer>): Promise<void>;
	addEventListener(
		name: 'inputreport',
		listener: (event: InputReport) => void
	): void;
	removeEventListener(
		name: 'inputreport',
		listener: (event: InputReport) => void
	): void;
};
type Hid = {
	requestDevice(options: {filters: {vendorId: number}[]}): Promise<Device[]>;
	addEventListener(
		name: 'disconnect',
		listener: (event: {device: Device}) => void
	): void;
	removeEventListener(
		name: 'disconnect',
		listener: (event: {device: Device}) => void
	): void;
};
function hasHid(value: Navigator): value is Navigator & {hid: Hid} {
	return 'hid' in value;
}
function compatible(collections: Collection[]): boolean {
	return collections.some(
		collection =>
			(collection.usagePage >= 0xff00 &&
				collection.outputReports.some(
					report =>
						report.reportId === 2 &&
						report.items.reduce(
							(bits, item) => bits + item.reportCount * item.reportSize,
							0
						) === 504
				) &&
				collection.inputReports.some(report => report.reportId === 2)) ||
			compatible(collection.children)
	);
}
export type SayoDiagnostic = Awaited<ReturnType<typeof connectSayo>>['info'];

export async function connectSayo(onDisconnect: () => void) {
	if (
		typeof navigator === 'undefined' ||
		!hasHid(navigator) ||
		!globalThis.isSecureContext
	) {
		throw new Error(
			'Usa Chrome o Edge con HTTPS o localhost para conectar por WebHID.'
		);
	}
	const hid = navigator.hid;
	const devices = await hid.requestDevice({filters: [{vendorId: 0x8089}]});
	const device = devices.find(
		candidate =>
			candidate.vendorId === 0x8089 && compatible(candidate.collections)
	);
	if (!device) {
		throw new Error(
			devices.length
				? 'No se encontró una interfaz Sayo compatible con informes de 63 bytes.'
				: 'No se seleccionó ningún dispositivo.'
		);
	}
	await device.open();
	const transport = createTransport(device);
	let closed = false;
	const disconnected = (event: {device: Device}) => {
		if (event.device === device) {
			transport.dispose();
			hid.removeEventListener('disconnect', disconnected);
			closed = true;
			onDisconnect();
		}
	};
	hid.addEventListener('disconnect', disconnected);
	const close = async () => {
		transport.dispose();
		hid.removeEventListener('disconnect', disconnected);
		if (!closed) {
			closed = true;
			await device.close();
		}
	};
	try {
		const identification = decodeIdentification(
			await transport.request(0),
			device.productId
		);
		const experimentalProfile =
			device.productId === 11 &&
			identification.firmware === 0x089a &&
			identification.model === 5;
		const request = async (command: number, payload: number[]) => {
			if (!identification.support.includes(command)) {
				throw new Error(
					'El dispositivo no anuncia soporte para esta operación.'
				);
			}
			return decodeReply(
				await transport.request(command, payload),
				experimentalProfile,
				command
			);
		};
		let discovery: Promise<SayoDiscovery> | undefined;
		const detectKeys = (refresh = false) => {
			if (!discovery || refresh) {
				discovery = discoverKeys(async index => {
					const command = identification.support.includes(22) ? 22 : 6;
					try {
						const reply = await request(command, keyReadPayload(index));
						if (command === 22) {
							const layout = decodeKeyLayout(reply.payload, index);
							return {
								index,
								geometry: {
									x: layout.x,
									y: layout.y,
									width: layout.width,
									height: layout.height
								}
							};
						}
						decodeKey(reply.payload, index);
						return {index, geometry: null};
					} catch (error) {
						if (error instanceof SayoStatusError && error.status === 255) {
							return null;
						}
						throw error;
					}
				});
			}
			return discovery;
		};
		const readLighting = async (index: number) => {
			if (!experimentalProfile) {
				throw new Error(
					'Lectura de iluminación aún no implementada para este firmware.'
				);
			}
			const reply = await request(16, keyReadPayload(index));
			try {
				return {...decodeLighting(reply.payload, index), reply};
			} catch (error) {
				throw new Error(
					error instanceof Error ? error.message : 'Iluminación inválida.'
				);
			}
		};
		const loadKeyboard = async (refresh: boolean) => {
			const layout = await detectKeys(refresh);
			const lighting = await readCurrentColors(
				layout.keys.map(key => key.index),
				readLighting
			);
			return {layout, lighting};
		};
		const mappingWriter = createMappingWriter({
			read: async index => (await request(22, keyReadPayload(index))).payload,
			write: async (_index, payload) => {
				if (!experimentalProfile) {
					throw new Error('Firmware no compatible.');
				}
				await request(22, payload);
			}
		});

		let initialKeyboard: ReturnType<typeof loadKeyboard> | undefined;
		return {
			close,
			readLighting,
			applyShortcut: mappingWriter.apply,
			restoreMapping: mappingWriter.restore,
			readActions: async (index: number) => {
				const reply = await request(22, keyReadPayload(index));
				return decodeActions(reply.payload, index);
			},
			loadKeyboard: (refresh = false) => {
				if (!initialKeyboard || refresh) {
					initialKeyboard = loadKeyboard(refresh);
				}
				return initialKeyboard;
			},
			readKey: async (index: number) => {
				const reply = await request(6, keyReadPayload(index));
				try {
					return {...decodeKey(reply.payload, index), reply};
				} catch (error) {
					const message =
						error instanceof Error ? error.message : 'Asignación inválida.';
					throw new Error(message);
				}
			},
			setLighting: async (index: number, color: string) => {
				if (!experimentalProfile) {
					throw new Error(
						'Prueba de iluminación disponible solo para el firmware identificado 8089:000b / 0x089a.'
					);
				}
				return request(0x10, lightingPayload(index, color));
			},
			info: {
				name: device.productName,
				vendorId: device.vendorId,
				productId: device.productId,
				collections: device.collections,
				...identification
			}
		};
	} catch (error) {
		await close().catch(() => undefined);
		throw error;
	}
}
