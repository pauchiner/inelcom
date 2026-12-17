import {useEffect, useState} from 'react';
import {preparePassword} from '@/lib/sayo/password';
import {Button} from '@inelcom/ui';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {shortcutFromCode, type decodeActions} from '@/lib/sayo/mapping';

type Mapping = ReturnType<typeof decodeActions>;
type Shortcut = ReturnType<typeof shortcutFromCode>;
type Props = {
	index: number;
	active: boolean;
	disabled: boolean;
	read: (index: number) => Promise<Mapping>;
	apply: (
		index: number,
		slot: number,
		snapshot: number[],
		shortcut: Shortcut
	) => Promise<Mapping>;
	restore: (index: number) => Promise<Mapping>;
};

export function SayoMapping({
	index,
	active,
	disabled,
	read,
	apply,
	restore
}: Props) {
	const [mappings, setMappings] = useState<Record<number, Mapping>>({});
	const [drafts, setDrafts] = useState<Record<number, Shortcut>>({});
	const [error, setError] = useState('');
	const [message, setMessage] = useState('');
	const [slot, setSlot] = useState('0');
	const [restoreAvailable, setRestoreAvailable] = useState<
		Record<number, boolean>
	>({});
	const [password, setPassword] = useState('');
	const [revealed, setRevealed] = useState(false);
	const [prepared, setPrepared] = useState(false);
	useEffect(() => {
		setPassword('');
		setRevealed(false);
		setPrepared(false);
		setMessage('');
		setError('');
		setSlot('0');
	}, [index, active]);
	const mapping = mappings[index];
	return (
		<div className="min-w-0 space-y-4 border bg-muted/15 p-4">
			<div>
				<p className="pb-2 text-xs uppercase tracking-widest text-muted-foreground">
					Acción de tecla
				</p>
				<h3 className="font-semibold">K{index + 1}</h3>
			</div>
			<Button
				className="w-full"
				variant="outline"
				disabled={disabled}
				onClick={() => {
					setError('');
					void read(index)
						.then(result =>
							setMappings(current => ({...current, [index]: result}))
						)
						.catch(() =>
							setError(
								'No se pudo leer la asignación. Vuelve a conectar el teclado e inténtalo de nuevo.'
							)
						);
				}}
			>
				Leer acciones actuales
			</Button>
			{mapping && (
				<div className="space-y-2">
					<p className="text-xs text-muted-foreground">
						{mapping.actions.length} posiciones de acción recibidas. Los tipos
						aún no interpretados se conservan sin cambios.
					</p>
					<ul className="divide-y border px-3">
						{mapping.actions.map(action => (
							<li
								className="flex justify-between gap-2 py-2 text-xs"
								key={action.slot}
							>
								<span>Posición {action.slot + 1}</span>
								<span>
									{action.mode === 0
										? 'Sin interpretar'
										: 'Acción del dispositivo'}
								</span>
							</li>
						))}
					</ul>
				</div>
			)}
			<div className="border-t pt-4">
				<Label htmlFor="mapping-slot">Posición que se modificará</Label>
				<select
					id="mapping-slot"
					className="my-2 h-9 w-full border bg-background px-2 text-xs"
					disabled={disabled || !mapping}
					value={slot}
					onChange={event => setSlot(event.target.value)}
				>
					{(mapping?.actions ?? []).map(action => (
						<option key={action.slot} value={action.slot}>
							Posición {action.slot + 1}
							{action.mode === 8 ? ' · Teclado' : ' · Tipo no editable'}
						</option>
					))}
				</select>
				<Label htmlFor="mapping-shortcut">Atajo de teclado</Label>
				<Input
					id="mapping-shortcut"
					className="mt-2"
					readOnly
					disabled={disabled}
					value={drafts[index]?.label ?? ''}
					placeholder="Haz clic y pulsa un atajo"
					onKeyDown={event => {
						if (event.key === 'Tab') {
							return;
						}
						event.preventDefault();
						if (['Control', 'Shift', 'Alt', 'Meta'].includes(event.key)) {
							return;
						}
						try {
							const shortcut = shortcutFromCode(event.code, {
								control: event.ctrlKey,
								shift: event.shiftKey,
								alt: event.altKey,
								meta: event.metaKey
							});
							setDrafts(current => ({...current, [index]: shortcut}));
							setError('');
						} catch (failure) {
							setError(
								failure instanceof Error
									? failure.message
									: 'Atajo no compatible.'
							);
						}
					}}
				/>
				<p className="pt-2 text-xs text-muted-foreground">
					Pulsa un atajo para prepararlo. Aplicar modifica solo la posición
					seleccionada. Tab sale del campo.
				</p>
			</div>
			{drafts[index] && (
				<Button
					variant="ghost"
					size="sm"
					disabled={disabled}
					onClick={() =>
						setDrafts(current => {
							const next = {...current};
							delete next[index];
							return next;
						})
					}
				>
					Descartar atajo
				</Button>
			)}
			<Button
				className="w-full"
				disabled={
					disabled ||
					!mapping ||
					!drafts[index] ||
					mapping.actions[Number(slot)]?.mode !== 8
				}
				onClick={() => {
					const draft = drafts[index];
					if (!mapping || !draft) {
						return;
					}
					setError('');
					setMessage('');
					setRestoreAvailable(current => ({...current, [index]: true}));
					void apply(index, Number(slot), mapping.snapshot, draft)
						.then(result => {
							setMappings(current => ({...current, [index]: result}));
							setMessage(
								'Atajo escrito y comprobado por lectura. Prueba la tecla en una aplicación segura.'
							);
						})
						.catch(failure =>
							setError(
								failure instanceof Error
									? failure.message
									: 'No se pudo verificar el cambio.'
							)
						);
				}}
			>
				Aplicar atajo · Experimental
			</Button>
			{restoreAvailable[index] && (
				<Button
					className="w-full"
					variant="outline"
					disabled={disabled}
					onClick={() => {
						setError('');
						void restore(index)
							.then(result => {
								setMappings(current => ({...current, [index]: result}));
								setRestoreAvailable(current => ({...current, [index]: false}));
								setMessage('Asignación original restaurada y verificada.');
							})
							.catch(failure =>
								setError(
									failure instanceof Error
										? failure.message
										: 'No se pudo restaurar.'
								)
							);
					}}
				>
					Restaurar asignación original
				</Button>
			)}
			<p className="text-xs text-muted-foreground">
				Primero lee la tecla. La copia para restaurar dura esta conexión. No se
				envía el guardado permanente.
			</p>
			<details>
				<summary className="cursor-pointer">
					Macro de contraseña · Preparación
				</summary>
				<div className="mt-3 space-y-3">
					<p className="text-xs text-muted-foreground">
						US ANSI · La escritura de macros aún no está disponible. La
						contraseña se teclearía en la aplicación enfocada; no se añade
						Enter.
					</p>
					<Label htmlFor="mapping-password">Texto de la macro</Label>
					<Input
						id="mapping-password"
						type={revealed ? 'text' : 'password'}
						autoComplete="off"
						spellCheck={false}
						maxLength={64}
						disabled={disabled}
						value={password}
						onChange={event => {
							setPassword(event.target.value);
							setPrepared(false);
						}}
					/>
					<Button
						size="sm"
						variant="ghost"
						disabled={disabled}
						onClick={() => setRevealed(current => !current)}
					>
						{revealed ? 'Ocultar' : 'Mostrar'}
					</Button>
					<Button
						size="sm"
						variant="outline"
						disabled={disabled || !password}
						onClick={() => {
							try {
								preparePassword(password);
								setPrepared(true);
								setPassword('');
								setRevealed(false);
								setError('');
							} catch (failure) {
								setError(
									failure instanceof Error
										? failure.message
										: 'Macro no compatible.'
								);
							}
						}}
					>
						Validar y descartar texto
					</Button>
					{prepared && (
						<p className="text-xs">
							Texto compatible con el codificador US ANSI. Se ha descartado; no
							se escribió en el teclado.
						</p>
					)}
					<p className="text-xs text-muted-foreground">
						Usa texto de prueba mientras verificamos el almacenamiento. No se
						envía al servidor ni se incluye en diagnósticos. Cambiar de tecla o
						desconectar descarta el texto.
					</p>
				</div>
			</details>
			{message && (
				<p role="status" className="text-xs">
					{message}
				</p>
			)}
			{error && (
				<p role="alert" className="text-xs text-destructive">
					{error}
				</p>
			)}
		</div>
	);
}
