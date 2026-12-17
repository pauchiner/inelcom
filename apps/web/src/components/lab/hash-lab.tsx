import {FingerprintIcon} from '@phosphor-icons/react';
import {
	CodeBlock,
	CodeBlockActions,
	CodeBlockContent,
	CodeBlockCopyButton,
	CodeBlockHeader,
	CodeBlockTitle
} from '@inelcom/ui';
import {useEffect, useState} from 'react';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {LabCard} from './lab-card';

const INITIAL_TEXT = 'SAI';
const IDENTICON_CELLS = 64;
const IDENTICON_COLUMNS = 8;
const MIRROR_COLUMNS = IDENTICON_COLUMNS / 2;
const SHA256_HEX_LENGTH = 64;
const BYTE_COUNT = SHA256_HEX_LENGTH / 2;

function hexToBytes(hash: string): number[] {
	return Array.from({length: BYTE_COUNT}, (_, index) => {
		if (hash.length !== SHA256_HEX_LENGTH) {
			return 0;
		}
		return Number.parseInt(hash.slice(index * 2, index * 2 + 2), 16);
	});
}

function identiconCells(hash: string): number[] {
	const bytes = hexToBytes(hash);
	return Array.from({length: IDENTICON_CELLS}, (_, index) => {
		const row = Math.floor(index / IDENTICON_COLUMNS);
		const column = index % IDENTICON_COLUMNS;
		const mirrored =
			column < MIRROR_COLUMNS ? column : IDENTICON_COLUMNS - 1 - column;
		return bytes[row * MIRROR_COLUMNS + mirrored];
	});
}

export function HashLab() {
	const [text, setText] = useState(INITIAL_TEXT);
	const [hash, setHash] = useState('');

	useEffect(() => {
		let cancelled = false;

		if (text === '' || typeof crypto.subtle === 'undefined') {
			setHash('');
			return;
		}

		crypto.subtle
			.digest('SHA-256', new TextEncoder().encode(text))
			.then(buffer => {
				if (cancelled) {
					return;
				}
				const digest = Array.from(new Uint8Array(buffer), byte =>
					byte.toString(16).padStart(2, '0')
				).join('');
				setHash(digest);
			})
			.catch(() => {
				if (!cancelled) {
					setHash('');
				}
			});

		return () => {
			cancelled = true;
		};
	}, [text]);

	const ready = hash.length === SHA256_HEX_LENGTH;
	const cells = identiconCells(hash);

	return (
		<LabCard
			description="Convierte cualquier texto en su huella SHA-256 y en un patrón de colores."
			icon={<FingerprintIcon className="text-violet-500" />}
			title="Huella"
		>
			<div className="flex flex-col gap-1.5">
				<Label htmlFor="hash-input">Texto</Label>
				<Input
					autoComplete="off"
					id="hash-input"
					onChange={event => setText(event.target.value)}
					placeholder="Escribe algo…"
					spellCheck={false}
					value={text}
				/>
			</div>

			<div className="flex items-start gap-3">
				{ready ? (
					<div className="grid size-24 shrink-0 grid-cols-8 gap-0.5" key={hash}>
						{cells.map((byte, index) => (
							<span
								className="pop aspect-square"
								key={index}
								style={{
									backgroundColor: `oklch(0.72 0.13 ${Math.round((byte / 255) * 360)})`,
									animationDelay: `${index * 2}ms`
								}}
							/>
						))}
					</div>
				) : (
					<div className="grid size-24 shrink-0 grid-cols-8 gap-0.5">
						{Array.from({length: IDENTICON_CELLS}, (_, index) => (
							<span className="aspect-square bg-muted" key={index} />
						))}
					</div>
				)}
				<div className="min-w-0 flex-1">
					<CodeBlock size="sm">
						<CodeBlockHeader>
							<CodeBlockTitle>SHA-256</CodeBlockTitle>
							<CodeBlockActions>
								<CodeBlockCopyButton aria-label="Copiar hash" value={hash} />
							</CodeBlockActions>
						</CodeBlockHeader>
						<CodeBlockContent className="break-all text-xs" wrap>
							{ready ? hash : '—'}
						</CodeBlockContent>
					</CodeBlock>
				</div>
			</div>

			<p className="font-sans text-xs text-muted-foreground">
				{ready
					? '256 bits · 64 caracteres hexadecimales'
					: 'Escribe algo para calcular la huella.'}
			</p>
		</LabCard>
	);
}
