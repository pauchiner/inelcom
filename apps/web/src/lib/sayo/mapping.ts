import {decodeKeyLayout} from './protocol';

export function decodeActions(payload: number[], index: number) {
	decodeKeyLayout(payload, index);
	return {
		index,
		mode: payload[2],
		// Preserve reserved fields and unknown modes in memory. Do not write
		// defaults over an action the adapter cannot interpret yet.
		snapshot: [...payload],
		actions: Array.from({length: (payload.length - 16) / 6}, (_, slot) => {
			const offset = 16 + slot * 6;
			return {
				slot,
				mode: payload[offset],
				reserved: payload[offset + 1],
				values: payload.slice(offset + 2, offset + 6)
			};
		})
	};
}

// USB HID keyboard usage IDs describe physical keys, not text characters.
export function shortcutFromCode(
	code: string,
	modifiers: {control: boolean; shift: boolean; alt: boolean; meta: boolean}
) {
	let usage: number | undefined;
	if (/^Key[A-Z]$/.test(code)) {
		usage = code.charCodeAt(3) - 65 + 4;
	} else if (/^Digit[0-9]$/.test(code)) {
		usage = code === 'Digit0' ? 39 : Number(code.slice(5)) + 29;
	} else if (/^F([1-9]|1[0-2])$/.test(code)) {
		usage = Number(code.slice(1)) + 57;
	} else {
		const named: Record<string, number> = {
			Enter: 40,
			Escape: 41,
			Backspace: 42,
			Tab: 43,
			Space: 44,
			ArrowRight: 79,
			ArrowLeft: 80,
			ArrowDown: 81,
			ArrowUp: 82
		};
		usage = named[code];
	}
	if (usage === undefined) {
		throw new Error('Elige una letra, número, F1–F12 o tecla de navegación.');
	}
	return {
		usage,
		modifiers:
			(modifiers.control ? 1 : 0) |
			(modifiers.shift ? 2 : 0) |
			(modifiers.alt ? 4 : 0) |
			(modifiers.meta ? 8 : 0),
		label: [
			modifiers.control ? 'Ctrl' : '',
			modifiers.shift ? 'Shift' : '',
			modifiers.alt ? 'Alt' : '',
			modifiers.meta ? 'Meta' : '',
			code.replace(/^Key|^Digit/, '')
		]
			.filter(Boolean)
			.join(' + ')
	};
}

export type Shortcut = ReturnType<typeof shortcutFromCode>;

export function replaceShortcut(
	snapshot: number[],
	index: number,
	slot: number,
	shortcut: Shortcut
) {
	const mapping = decodeActions(snapshot, index);
	const action = mapping.actions[slot];
	if (!Number.isInteger(slot) || !action || action.mode !== 8) {
		throw new Error(
			'Solo se pueden editar las acciones existentes de teclado tipo 8.'
		);
	}
	if (
		!Number.isInteger(shortcut.usage) ||
		shortcut.usage < 4 ||
		shortcut.usage > 231 ||
		!Number.isInteger(shortcut.modifiers) ||
		shortcut.modifiers < 0 ||
		shortcut.modifiers > 15
	) {
		throw new Error('Atajo inválido.');
	}
	// Experimental 8089:000b keyboard record: modifier byte then HID usage.
	// Preserve geometry, mode, reserved bytes, timing and all other slots.
	const next = [...snapshot];
	next[16 + slot * 6 + 2] = shortcut.modifiers;
	next[16 + slot * 6 + 3] = shortcut.usage;
	return next;
}

export function sameMapping(first: number[], second: number[]) {
	return (
		first.length === second.length &&
		first.every((byte, index) => byte === second[index])
	);
}

export function createMappingWriter(io: {
	read: (index: number) => Promise<number[]>;
	write: (index: number, payload: number[]) => Promise<void>;
}) {
	let busy = false;
	const backups = new Map<number, {original: number[]; expected: number[]}>();
	const commit = async (index: number, expected: number[], next: number[]) => {
		if (busy) {
			throw new Error('Hay una escritura en curso.');
		}
		decodeActions(expected, index);
		decodeActions(next, index);
		busy = true;
		try {
			const current = await io.read(index);
			if (!sameMapping(current, expected)) {
				throw new Error(
					'La asignación cambió. Vuelve a leerla antes de aplicar.'
				);
			}
			if (!backups.has(index)) {
				backups.set(index, {original: [...current], expected: [...next]});
			}
			const backup = backups.get(index);
			if (backup) {
				backup.expected = [...next];
			}
			try {
				const payload = [...next];
				payload[0] = 1;
				await io.write(index, payload);
				const actual = await io.read(index);
				if (!sameMapping(actual, next)) {
					throw new Error('No coincide la lectura.');
				}
				return decodeActions(actual, index);
			} catch {
				throw new Error(
					'No se pudo verificar el cambio. No lo repitas: vuelve a leer la tecla y comprueba su acción. La copia original sigue disponible durante esta conexión.'
				);
			}
		} finally {
			busy = false;
		}
	};
	return {
		apply: (
			index: number,
			slot: number,
			snapshot: number[],
			shortcut: Shortcut
		) =>
			commit(index, snapshot, replaceShortcut(snapshot, index, slot, shortcut)),
		restore: async (index: number) => {
			const backup = backups.get(index);
			if (!backup) {
				throw new Error('No hay una copia original en esta conexión.');
			}
			const current = await io.read(index);
			// Only restore an original or the last attempted value. Never overwrite
			// an unrelated change made by another configurator.
			if (
				!sameMapping(current, backup.expected) &&
				!sameMapping(current, backup.original)
			) {
				throw new Error(
					'La tecla cambió fuera de esta sesión; no se restauró.'
				);
			}
			const restored = await commit(index, current, backup.original);
			backups.delete(index);
			return restored;
		}
	};
}
