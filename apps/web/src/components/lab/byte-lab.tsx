import {
	ArrowsClockwiseIcon,
	BackspaceIcon,
	BinaryIcon,
	ShuffleIcon
} from '@phosphor-icons/react';
import {Button} from '@inelcom/ui';
import {cn} from '@inelcom/ui';
import {useState} from 'react';
import {LabCard} from './lab-card';

const INITIAL_BITS = [false, true, false, false, false, false, false, true];
const PRINTABLE_START = 32;
const PRINTABLE_END = 126;

function toCharacter(value: number): string {
	if (value >= PRINTABLE_START && value <= PRINTABLE_END) {
		return String.fromCharCode(value);
	}
	return '·';
}

export function ByteLab() {
	const [bits, setBits] = useState<boolean[]>(INITIAL_BITS);

	const value = bits.reduce((total, bit) => total * 2 + (bit ? 1 : 0), 0);
	const outputs = [
		{label: 'Binario', value: bits.map(bit => (bit ? 1 : 0)).join('')},
		{
			label: 'Hex',
			value: `0x${value.toString(16).padStart(2, '0').toUpperCase()}`
		},
		{label: 'Decimal', value: String(value)},
		{label: 'ASCII', value: toCharacter(value)}
	];

	function toggleBit(index: number) {
		setBits(current =>
			current.map((bit, position) => (position === index ? !bit : bit))
		);
	}

	return (
		<LabCard
			description="Un byte, ocho interruptores. Cambia los bits y mira cómo se traducen."
			icon={<BinaryIcon className="text-emerald-500" />}
			title="Byte"
		>
			<div className="grid grid-cols-8 gap-1">
				{bits.map((bit, index) => (
					<button
						aria-label={`Bit ${7 - index}`}
						aria-pressed={bit}
						className={cn(
							'flex h-11 flex-col items-center justify-center gap-0.5 border text-xs font-medium transition-[background-color,border-color,transform] duration-200 active:translate-y-px focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-offset-2 focus-visible:outline-none',
							bit
								? 'border-foreground bg-foreground text-background'
								: 'border-border text-muted-foreground hover:-translate-y-0.5 hover:border-foreground/40'
						)}
						key={index}
						onClick={() => toggleBit(index)}
						type="button"
					>
						<span className="text-[0.625rem] text-muted-foreground">{7 - index}</span>
						{bit ? '1' : '0'}
					</button>
				))}
			</div>

			<div className="grid grid-cols-4 gap-1.5">
				{outputs.map(output => (
					<div className="min-w-0 border px-1.5 py-1" key={output.label}>
					<p className="text-xs tracking-wide text-muted-foreground uppercase">
							{output.label}
						</p>
						<p className="pop truncate font-mono text-xs" key={output.value}>
							{output.value}
						</p>
					</div>
				))}
			</div>

			<div className="flex flex-wrap gap-1.5">
				<Button
					onClick={() =>
						setBits(current => current.map(() => Math.random() > 0.5))
					}
					size="xs"
					variant="outline"
				>
					<ShuffleIcon />
					Aleatorio
				</Button>
				<Button
					onClick={() => setBits(current => current.map(bit => !bit))}
					size="xs"
					variant="outline"
				>
					<ArrowsClockwiseIcon />
					Invertir
				</Button>
				<Button
					onClick={() => setBits([...INITIAL_BITS])}
					size="xs"
					variant="ghost"
				>
					<BackspaceIcon />
					Reset
				</Button>
			</div>
		</LabCard>
	);
}
