import {redactSayoDiagnostic} from './diagnostics';

export async function readCurrentColors(
	indices: number[],
	read: (index: number) => Promise<{color: string | null; effect: number}>
): Promise<{
	colors: Record<number, string>;
	effects: Record<number, number>;
	error: string;
}> {
	const colors: Record<number, string> = {};
	const effects: Record<number, number> = {};
	let error = '';
	for (const index of indices) {
		try {
			const lighting = await read(index);
			effects[index] = lighting.effect;
			if (lighting.color !== null) {
				colors[index] = lighting.color;
			}
		} catch (failure) {
			error =
				failure instanceof Error
					? redactSayoDiagnostic(failure.message)
					: 'No se pudo leer la iluminación.';
			// Stop on an unknown reply or timeout. Retain the successful reads,
			// and do not issue more commands on a potentially invalid transport.
			break;
		}
	}
	return {colors, effects, error};
}
