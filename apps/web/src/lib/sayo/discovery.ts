export type SayoKey = {
	index: number;
	geometry: {x: number; y: number; width: number; height: number} | null;
};
export type SayoDiscovery = {
	keys: SayoKey[];
	complete: boolean;
	message: string;
};

// An explicit end-of-range reply is the only evidence of the total count.
// Never turn a timeout or a malformed reply into a successful count.
export async function discoverKeys(
	read: (index: number) => Promise<SayoKey | null>
): Promise<SayoDiscovery> {
	const keys: SayoKey[] = [];
	try {
		for (let index = 0; index < 64; index++) {
			const key = await read(index);
			if (key === null) {
				return {
					keys,
					complete: true,
					message: keys.length
						? ''
						: 'El dispositivo no devolvió ninguna tecla.'
				};
			}
			if (key.index !== index) {
				throw new Error(
					'El dispositivo devolvió un índice diferente al solicitado.'
				);
			}
			keys.push(key);
		}
		return {
			keys,
			complete: false,
			message:
				'Se alcanzó el límite de 64 teclas; el recuento puede estar incompleto.'
		};
	} catch (error) {
		return {
			keys,
			complete: false,
			message:
				error instanceof Error
					? error.message
					: 'No se pudo leer la distribución.'
		};
	}
}

export function positionedKeys(keys: SayoKey[]) {
	const rectangles = keys.flatMap(key =>
		key.geometry ? [{index: key.index, ...key.geometry}] : []
	);
	if (
		rectangles.length !== keys.length ||
		rectangles.some(key => key.width <= 0 || key.height <= 0) ||
		rectangles.length === 0
	) {
		return null;
	}
	// Duplicate/overlapping coordinates are not a usable physical layout.
	if (
		rectangles.some((key, index) =>
			rectangles
				.slice(index + 1)
				.some(
					other =>
						key.x < other.x + other.width &&
						key.x + key.width > other.x &&
						key.y < other.y + other.height &&
						key.y + key.height > other.y
				)
		)
	) {
		return null;
	}
	const left = Math.min(...rectangles.map(key => key.x));
	const top = Math.min(...rectangles.map(key => key.y));
	const width = Math.max(...rectangles.map(key => key.x + key.width)) - left;
	const height = Math.max(...rectangles.map(key => key.y + key.height)) - top;
	if (width / height > 12 || height / width > 6) {
		return null;
	}
	return {
		width,
		height,
		keys: rectangles.map(key => ({
			index: key.index,
			left: ((key.x - left) / width) * 100,
			top: ((key.y - top) / height) * 100,
			width: (key.width / width) * 100,
			height: (key.height / height) * 100
		}))
	};
}
