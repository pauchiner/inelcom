import type {ReactNode} from 'react';
import type {SayoKey} from '@/lib/sayo/discovery';

type Props = {
	keys: SayoKey[];
	renderKey: (key: SayoKey) => ReactNode;
};

// Preserve the device's reading order while letting tiles reflow at every width.
// Physical coordinates must never impose a minimum width on the editor.
export function SayoKeyGrid({keys, renderKey}: Props) {
	const orderedKeys = keys.every(key => key.geometry !== null)
		? [...keys].sort(
				(first, second) =>
					(first.geometry?.y ?? 0) - (second.geometry?.y ?? 0) ||
					(first.geometry?.x ?? 0) - (second.geometry?.x ?? 0) ||
					first.index - second.index
			)
		: keys;
	return (
		<fieldset className="min-w-0 rounded-none border bg-muted/25 p-3 sm:p-4">
			<legend className="sr-only">Teclas del teclado</legend>
			<div
				className="grid min-w-0 gap-1.5 sm:gap-3"
				style={{
					gridTemplateColumns:
						keys.length === 12
							? 'repeat(6, minmax(0, 1fr))'
							: 'repeat(auto-fit, minmax(min(100%, 6.5rem), 1fr))'
				}}
			>
				{orderedKeys.map(key => (
					<div className="min-w-0" key={key.index}>
						{renderKey(key)}
					</div>
				))}
			</div>
		</fieldset>
	);
}
