import {encodeCommand} from './protocol';

type InputReport = {reportId: number; data: DataView};
export type SayoTransportDevice = {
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

// Replies have no transaction ID. Never overlap requests, and invalidate the
// transport after timeout/send failure so a late reply cannot satisfy a new call.
export function createTransport(
	device: SayoTransportDevice,
	timeoutMilliseconds = 3000
) {
	let pending: ((error: Error) => void) | undefined;
	let closed = false;
	const dispose = () => {
		closed = true;
		pending?.(new Error('Conexión cerrada.'));
	};
	const request = (
		command: number,
		payload: number[] = []
	): Promise<DataView> => {
		if (closed) {
			return Promise.reject(
				new Error('Conexión cerrada. Vuelve a conectar el dispositivo.')
			);
		}
		if (pending) {
			return Promise.reject(new Error('Ya hay una operación en curso.'));
		}
		const packet = encodeCommand(command, payload);
		return new Promise((resolve, reject) => {
			let settled = false;
			const cleanup = () => {
				settled = true;
				clearTimeout(timeout);
				device.removeEventListener('inputreport', receive);
				pending = undefined;
			};
			const fail = (error: Error) => {
				if (settled) {
					return;
				}
				closed = true;
				cleanup();
				reject(error);
			};
			const receive = (event: InputReport) => {
				if (event.reportId !== 2) {
					return;
				}
				const copy = new Uint8Array(event.data.byteLength);
				copy.set(
					new Uint8Array(
						event.data.buffer,
						event.data.byteOffset,
						event.data.byteLength
					)
				);
				cleanup();
				resolve(new DataView(copy.buffer));
			};
			const timeout = setTimeout(
				() =>
					fail(
						new Error(
							'Sayo no respondió. Desconecta y vuelve a conectar desde esta página.'
						)
					),
				timeoutMilliseconds
			);
			pending = fail;
			device.addEventListener('inputreport', receive);
			void device
				.sendReport(2, packet)
				.catch(error =>
					fail(
						error instanceof Error
							? error
							: new Error('Error al enviar el informe.')
					)
				);
		});
	};
	return {request, dispose};
}
