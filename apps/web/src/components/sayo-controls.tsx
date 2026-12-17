import {useEffect, useRef, useState} from 'react';
import {
	KeyboardIcon,
	LightningIcon,
	ArrowsClockwiseIcon,
	DownloadSimpleIcon
} from '@phosphor-icons/react';
import {Badge} from '@/components/ui/badge';
import {
	Button,
	Card,
	CardContent,
	CardHeader,
	CardTitle,
	CardDescription
} from '@inelcom/ui';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {SayoKeyGrid} from '@/components/sayo-key-grid';
import {SayoMapping} from '@/components/sayo-mapping';
import type {connectSayo} from '@/lib/sayo/adapter';
import {redactSayoDiagnostic} from '@/lib/sayo/diagnostics';
import type {SayoDiscovery, SayoKey} from '@/lib/sayo/discovery';

type Session = Awaited<ReturnType<typeof connectSayo>>;
const PALETTE = [
	'#ff4060',
	'#ff9030',
	'#ffdc40',
	'#30d080',
	'#30b8ff',
	'#8060ff',
	'#ed60dd',
	'#ffffff',
	'#000000'
];

const PREVIEW_KEYS: SayoKey[] = Array.from({length: 12}, (_, index) => ({
	index,
	geometry: null
}));

export function SayoControls({session}: {session: Session | null}) {
	const [activeTab, setActiveTab] = useState<'lighting' | 'mapping'>(
		'lighting'
	);
	const [discovery, setDiscovery] = useState<SayoDiscovery | null>(null);
	const [manualCount, setManualCount] = useState('');
	const [manualKeys, setManualKeys] = useState<SayoKey[] | null>(null);
	const [selectedIndex, setSelectedIndex] = useState(0);
	const [ledIndex, setLedIndex] = useState('0');
	const [color, setColor] = useState('#204080');
	const [appliedColors, setAppliedColors] = useState<Record<number, string>>(
		{}
	);
	const [ledAssignments, setLedAssignments] = useState<Record<number, number>>(
		{}
	);
	const [busy, setBusy] = useState(Boolean(session));
	const operationLock = useRef(false);
	const [draftColors, setDraftColors] = useState<Record<number, string>>({});
	const [message, setMessage] = useState(
		session
			? 'Detectando teclas y leyendo colores…'
			: 'Conecta un teclado para empezar.'
	);
	const [error, setError] = useState('');
	const [history, setHistory] = useState<string[]>([]);
	const [pressed, setPressed] = useState('Haz clic aquí y pulsa una tecla.');
	useEffect(() => {
		let cancelled = false;
		if (!session) {
			setMessage('Conecta un teclado para empezar.');
			return;
		}
		operationLock.current = true;
		void session
			.loadKeyboard()
			.then(({layout: result, lighting}) => {
				if (cancelled) {
					return;
				}
				setDiscovery(result);
				setAppliedColors(lighting.colors);
				setColor(lighting.colors[0] ?? '#204080');
				if (lighting.error) {
					setHistory(current => [lighting.error, ...current].slice(0, 20));
				}
				setError(
					lighting.error
						? `No se pudieron leer todos los colores: ${lighting.error}`
						: ''
				);
				setBusy(false);
				setMessage(
					result.complete ? 'Detección terminada.' : 'Detección incompleta.'
				);
			})
			.catch(failure => {
				if (!cancelled) {
					setError(
						failure instanceof Error
							? redactSayoDiagnostic(failure.message)
							: 'No se pudo leer el teclado.'
					);
					setBusy(false);
					setMessage('');
				}
			})
			.finally(() => {
				operationLock.current = false;
			});
		return () => {
			cancelled = true;
		};
	}, [session]);
	const keys = session ? (manualKeys ?? discovery?.keys ?? []) : PREVIEW_KEYS;
	const selectKey = (key: SayoKey) => {
		setSelectedIndex(key.index);
		setLedIndex(String(ledAssignments[key.index] ?? key.index));
		setColor(draftColors[key.index] ?? appliedColors[key.index] ?? '#204080');
		setError('');
		setMessage('');
	};
	const detect = async () => {
		if (!session || operationLock.current) {
			return;
		}
		operationLock.current = true;
		setBusy(true);
		setError('');
		setMessage('Leyendo teclado…');
		try {
			const {layout: result, lighting} = await session.loadKeyboard(true);
			setDiscovery(result);
			setManualKeys(null);
			setAppliedColors(lighting.colors);
			setLedAssignments({});
			setDraftColors({});
			setError(lighting.error);
			if (lighting.error) {
				setHistory(current => [lighting.error, ...current].slice(0, 20));
			}
			setSelectedIndex(0);
			setLedIndex('0');
			setColor(lighting.colors[0] ?? '#204080');
			setMessage(
				result.complete
					? 'Teclado actualizado.'
					: 'Se ha leído parte del teclado.'
			);
		} catch (failure) {
			setError(
				failure instanceof Error
					? redactSayoDiagnostic(failure.message)
					: 'No se pudo actualizar el teclado.'
			);
		} finally {
			operationLock.current = false;
			setBusy(false);
		}
	};
	const changeColor = (value: string) => {
		setColor(value);
		setDraftColors(current => ({...current, [selectedIndex]: value}));
		setMessage('');
	};

	const run = async (operation: 'read' | 'light') => {
		if (!session || operationLock.current) {
			return;
		}
		operationLock.current = true;
		setBusy(true);
		setError('');
		setMessage('');
		try {
			const target = Number(ledIndex);
			if (operation === 'light' && ledIndex.trim() === '') {
				throw new Error('Introduce un índice LED.');
			}
			if (operation === 'read') {
				await session.readKey(selectedIndex);
			} else {
				await session.setLighting(target, color);
			}
			if (operation === 'light') {
				setAppliedColors(current => ({...current, [selectedIndex]: color}));
				setLedAssignments(current => ({...current, [selectedIndex]: target}));
				setDraftColors(current => {
					const next = {...current};
					delete next[selectedIndex];
					return next;
				});
			}

			setMessage(
				operation === 'light'
					? `Color aplicado a K${selectedIndex + 1}.`
					: `Asignación de K${selectedIndex + 1} leída. Abre el historial para ver los datos.`
			);
			setHistory(current =>
				[
					JSON.stringify(
						{operation, key: selectedIndex, led: target, color},
						null,
						2
					),
					...current
				].slice(0, 20)
			);
		} catch (failure) {
			const text =
				failure instanceof Error
					? redactSayoDiagnostic(failure.message)
					: 'Operación fallida.';
			setError(text);
			setHistory(current => [text, ...current].slice(0, 20));
		} finally {
			operationLock.current = false;
			setBusy(false);
		}
	};
	const readMapping = async (index: number) => {
		if (!session || operationLock.current) {
			throw new Error('El teclado está ocupado.');
		}
		operationLock.current = true;
		setBusy(true);
		try {
			return await session.readActions(index);
		} finally {
			operationLock.current = false;
			setBusy(false);
		}
	};

	const applyMapping: NonNullable<
		Parameters<typeof SayoMapping>[0]['apply']
	> = async (...arguments_) => {
		if (!session || operationLock.current) {
			throw new Error('El teclado está ocupado.');
		}
		operationLock.current = true;
		setBusy(true);
		try {
			return await session.applyShortcut(...arguments_);
		} catch {
			throw new Error(
				'No se pudo verificar la escritura. Lee de nuevo la tecla antes de repetir; puedes intentar restaurar el original durante esta conexión.'
			);
		} finally {
			operationLock.current = false;
			setBusy(false);
		}
	};
	const restoreMapping = async (index: number) => {
		if (!session || operationLock.current) {
			throw new Error('El teclado está ocupado.');
		}
		operationLock.current = true;
		setBusy(true);
		try {
			return await session.restoreMapping(index);
		} catch {
			throw new Error(
				'No se pudo restaurar. Comprueba la conexión y vuelve a leer la tecla.'
			);
		} finally {
			operationLock.current = false;
			setBusy(false);
		}
	};

	const keyButton = (key: SayoKey) => (
		<button
			type="button"
			disabled={busy || !session}
			aria-pressed={selectedIndex === key.index}
			aria-label={`Seleccionar tecla ${key.index + 1}`}
			className={`group relative flex min-h-24 sm:min-h-28 min-w-0 w-full flex-col items-start justify-between gap-2 rounded-none border bg-background p-1.5 sm:p-3 text-left shadow-sm transition-[border-color,box-shadow,background-color] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50 ${selectedIndex === key.index ? 'border-foreground bg-muted/50 ring-1 ring-foreground/15' : 'border-border hover:border-foreground/50'}`}
			onClick={() => selectKey(key)}
		>
			<span className="flex w-full items-center justify-between gap-2">
				<span className="font-mono text-xs font-medium text-muted-foreground">
					K{key.index + 1}
				</span>
				{selectedIndex === key.index && (
					<span className="size-1.5 rounded-full bg-foreground" />
				)}
			</span>
			<span
				className="h-2 w-full rounded-none border"
				style={{backgroundColor: appliedColors[key.index] ?? 'transparent'}}
			/>
			<span className="max-w-full break-all font-mono text-[0.6875rem] text-muted-foreground">
				{!session
					? 'Vista previa'
					: draftColors[key.index] &&
							draftColors[key.index] !== appliedColors[key.index]
						? 'Sin aplicar'
						: (appliedColors[key.index] ?? 'Color sin leer')}
			</span>
		</button>
	);
	const experimentalLighting =
		session?.info.productId === 11 &&
		session?.info.firmware === 0x089a &&
		session?.info.model === 5 &&
		session?.info.support.includes(16);
	const hasDrafts = Object.entries(draftColors).some(
		([index, value]) => value !== appliedColors[Number(index)]
	);
	const hasChanges =
		color !== appliedColors[selectedIndex] ||
		Number(ledIndex) !== (ledAssignments[selectedIndex] ?? selectedIndex);
	const countLabel = !session
		? 'Vista previa · 12 teclas de ejemplo'
		: busy && !discovery
			? 'Leyendo teclado…'
			: manualKeys
				? `${keys.length} teclas · Vista manual`
				: discovery?.complete
					? `${keys.length} teclas detectadas`
					: `${keys.length} teclas · Detección parcial`;
	return (
		<div className="grid min-w-0 gap-6 pt-6 lg:grid-cols-[14rem_minmax(0,1fr)]">
			<aside className="min-w-0">
				<p className="pb-2 text-xs font-medium text-muted-foreground">
					DISPOSITIVOS
				</p>
				<Card className="rounded-none border-l-2 border-l-foreground shadow-none">
					<CardContent className="p-3">
						<div className="flex items-start gap-3">
							<div className="flex size-8 shrink-0 items-center justify-center border bg-muted">
								<KeyboardIcon className="size-4" />
							</div>
							<div className="min-w-0">
								<p className="truncate text-xs font-medium">
									{session?.info.name || 'Tu teclado Sayo'}
								</p>
								<p className="pt-1 text-xs text-muted-foreground">
									{countLabel}
								</p>
							</div>
						</div>
						<p className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">
							<span
								className={`size-1.5 ${session ? 'bg-signal' : 'bg-muted-foreground'}`}
							/>
							{session
								? busy
									? 'Sincronizando'
									: 'Conectado por USB'
								: 'Conecta para configurar'}
						</p>
					</CardContent>
				</Card>
				<div className="mt-6 border-t pt-4">
					<p className="text-xs uppercase tracking-widest text-muted-foreground">
						Configuración
					</p>
					<div className="mt-3 space-y-1">
						{[
							{tab: 'lighting', label: 'Iluminación'},
							{tab: 'mapping', label: 'Asignación de teclas'}
						].map(item => (
							<button
								type="button"
								disabled={!session || busy}
								aria-pressed={activeTab === item.tab}
								key={item.tab}
								className={
									'flex min-h-10 w-full items-center gap-2 border-l-2 px-2 text-left text-xs focus-visible:outline-2 focus-visible:outline-ring ' +
									(activeTab === item.tab
										? 'border-foreground bg-muted font-medium'
										: 'border-transparent text-muted-foreground hover:bg-muted/50')
								}
								onClick={() =>
									setActiveTab(item.tab === 'mapping' ? 'mapping' : 'lighting')
								}
							>
								<LightningIcon className="size-4" />
								{item.label}
							</button>
						))}
					</div>
					<p className="pt-3 text-xs leading-relaxed text-muted-foreground">
						Los colores se leen al conectar. Los cambios se envían al pulsar
						Aplicar.
					</p>
				</div>
				{session && (
					<details className="mt-6 border-t pt-4 text-xs">
						<summary className="cursor-pointer">
							Información del dispositivo
						</summary>
						<dl className="mt-3 space-y-2">
							<div>
								<dt className="text-muted-foreground">Firmware</dt>
								<dd className="font-mono">{session.info.firmware}</dd>
							</div>
							<div>
								<dt className="text-muted-foreground">USB</dt>
								<dd className="font-mono">
									{session.info.vendorId.toString(16)}:
									{session.info.productId.toString(16)}
								</dd>
							</div>
						</dl>
					</details>
				)}
			</aside>
			<section className="min-w-0">
				<div className="flex flex-wrap items-center justify-between gap-3 pb-3">
					<div>
						<h2 className="text-base font-bold">
							{activeTab === 'lighting'
								? 'Iluminación'
								: 'Asignación de teclas'}
						</h2>
						<p className="pt-1 text-xs text-muted-foreground">
							{!session
								? 'Vista previa · Conecta tu teclado para cargar su distribución.'
								: hasDrafts
									? 'Tienes colores sin aplicar.'
									: 'Configuración del teclado conectado'}
						</p>
					</div>
					<div className="flex items-center gap-2">
						{hasDrafts && (
							<Button
								size="sm"
								variant="ghost"
								disabled={busy || !session}
								onClick={() => {
									setDraftColors({});
									setColor(appliedColors[selectedIndex] ?? '#204080');
								}}
							>
								Descartar cambios
							</Button>
						)}
						<Button
							size="sm"
							variant="outline"
							disabled={busy || !session || hasDrafts}
							onClick={() => void detect()}
							title={
								hasDrafts
									? 'Aplica o descarta los cambios antes de actualizar.'
									: 'Volver a leer el teclado'
							}
						>
							<ArrowsClockwiseIcon className={busy ? 'animate-spin' : ''} />
							Actualizar
						</Button>
					</div>
				</div>
				<Card
					className="overflow-hidden rounded-none shadow-sm"
					aria-busy={busy}
				>
					<CardHeader className="border-b">
						<div className="flex flex-wrap items-start justify-between gap-3">
							<div>
								<CardTitle>Distribución de teclas</CardTitle>
								<CardDescription>
									Selecciona una tecla para configurar su color o acción.
								</CardDescription>
							</div>
							<Badge variant="outline">{countLabel}</Badge>
						</div>
					</CardHeader>
					<CardContent className="space-y-5 p-4">
						{discovery && !discovery.complete && (
							<p className="break-all text-xs text-destructive">
								La distribución está incompleta. Puedes volver a conectar el
								teclado o ajustar la vista en Opciones avanzadas.
							</p>
						)}
						<div className="grid min-w-0 gap-6 2xl:grid-cols-[minmax(0,1fr)_15rem]">
							<div className="min-w-0">
								{keys.length === 0 ? (
									<p className="py-10 text-center text-muted-foreground">
										{busy
											? 'Leyendo distribución del dispositivo…'
											: 'No hay teclas disponibles. Puedes introducir el número manualmente abajo.'}
									</p>
								) : (
									<SayoKeyGrid keys={keys} renderKey={keyButton} />
								)}
								<p className="pt-4 text-xs text-muted-foreground">
									{!session
										? 'Vista de ejemplo.'
										: 'Vista adaptable de tu teclado.'}{' '}
									Selecciona una tecla para configurar su color o acción.
								</p>
							</div>
							<div hidden={activeTab !== 'mapping'}>
								<SayoMapping
									active={activeTab === 'mapping'}
									index={selectedIndex}
									disabled={busy || !session || keys.length === 0}
									read={readMapping}
									apply={applyMapping}
									restore={restoreMapping}
								/>
							</div>
							<div hidden={activeTab !== 'lighting'}>
								<div className="min-w-0 space-y-4 rounded-none border bg-muted/15 p-4">
									<div>
										<p className="pb-2 text-xs uppercase tracking-widest text-muted-foreground">
											Tecla seleccionada
										</p>
										<h3 className="font-semibold">
											{keys.length ? `K${selectedIndex + 1}` : 'Sin selección'}
										</h3>
										<p className="text-xs text-muted-foreground">
											{appliedColors[selectedIndex]
												? `Color actual: ${appliedColors[selectedIndex]}`
												: !session
													? 'Conecta para editar el color.'
													: 'Color actual sin leer.'}
										</p>
									</div>
									<div className="flex items-center gap-3">
										<Input
											aria-label="Elegir color de la tecla"
											type="color"
											value={color}
											disabled={busy || !session || keys.length === 0}
											onChange={event => changeColor(event.target.value)}
											className="h-12 w-16 cursor-pointer rounded-none"
										/>
										<span className="font-mono text-sm">{color}</span>
									</div>
									<fieldset
										className="flex flex-wrap gap-2"
										aria-label="Colores predefinidos"
									>
										{PALETTE.map(preset => (
											<button
												key={preset}
												type="button"
												aria-label={`Elegir color ${preset}`}
												aria-pressed={color === preset}
												disabled={busy || !session || keys.length === 0}
												onClick={() => changeColor(preset)}
												className={`size-8 rounded-none border-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${color === preset ? 'border-foreground ring-2 ring-ring ring-offset-2' : 'border-border'}`}
												style={{backgroundColor: preset}}
											/>
										))}
									</fieldset>
									<Button
										className="w-full rounded-none"
										disabled={
											busy ||
											!session ||
											keys.length === 0 ||
											!experimentalLighting ||
											!hasChanges
										}
										onClick={() => void run('light')}
									>
										Aplicar color a K{selectedIndex + 1}
									</Button>
									<p className="text-xs text-muted-foreground">
										Los cambios se aplican al teclado. No se envía un guardado
										permanente.
									</p>
									<details>
										<summary className="text-xs">
											Ajustar correspondencia LED
										</summary>
										<Label htmlFor="hardware-led-index" className="mt-2 block">
											Índice LED (empieza en 0)
										</Label>
										<Input
											id="hardware-led-index"
											type="number"
											min="0"
											max="255"
											step="1"
											value={ledIndex}
											disabled={busy || !session}
											onChange={event => setLedIndex(event.target.value)}
										/>
										<p className="pt-1 text-xs text-muted-foreground">
											Por defecto usamos el índice de tecla. Si cambia otro LED,
											ajusta este valor; la correspondencia se recuerda durante
											esta conexión.
										</p>
									</details>
								</div>
							</div>
						</div>
						<div aria-live="polite">
							{busy ? (
								<p>{message || 'Aplicando cambio…'}</p>
							) : (
								message && <p>{message}</p>
							)}
							{error && (
								<p role="alert" className="break-all text-destructive">
									No se pudo completar la operación. Vuelve a conectar el
									teclado o revisa los detalles en Diagnóstico.
								</p>
							)}
						</div>
						<details>
							<summary className="cursor-pointer">
								Opciones avanzadas · Distribución manual
							</summary>
							<p className="py-2 text-xs text-muted-foreground">
								Si falla la detección, introduce el número de teclas físicas.
								Esto solo cambia la vista; no confirma cuántos LED hay.
							</p>
							<div className="flex items-end gap-2">
								<div>
									<Label htmlFor="manual-key-count">Número de teclas</Label>
									<Input
										id="manual-key-count"
										type="number"
										min="1"
										max="64"
										step="1"
										value={manualCount}
										disabled={busy || !session}
										onChange={event => setManualCount(event.target.value)}
									/>
								</div>
								<Button
									variant="outline"
									disabled={busy || !session}
									onClick={() => {
										const count = Number(manualCount);
										if (!Number.isInteger(count) || count < 1 || count > 64) {
											setError('Introduce un número entre 1 y 64.');
											return;
										}
										setManualKeys(
											Array.from({length: count}, (_, index) => ({
												index,
												geometry: null
											}))
										);
										setSelectedIndex(0);
										setLedIndex(String(ledAssignments[0] ?? 0));
										setColor(appliedColors[0] ?? '#204080');
										setError('');
									}}
								>
									Usar distribución
								</Button>
							</div>
						</details>
						<details>
							<summary className="cursor-pointer">Diagnóstico</summary>
							<Button
								className="my-3 mr-2"
								variant="ghost"
								size="sm"
								disabled={!session}
								onClick={() => {
									const url = URL.createObjectURL(
										new Blob(
											[
												JSON.stringify(
													{device: session?.info, discovery, error, history},
													null,
													2
												)
											],
											{type: 'application/json'}
										)
									);
									const link = document.createElement('a');
									link.href = url;
									link.download = 'sayo-diagnostic.json';
									link.click();
									URL.revokeObjectURL(url);
								}}
							>
								<DownloadSimpleIcon />
								Exportar diagnóstico
							</Button>
							<Button
								className="my-3"
								variant="outline"
								disabled={
									busy ||
									!session ||
									keys.length === 0 ||
									!session?.info.support.includes(6)
								}
								onClick={() => void run('read')}
							>
								Leer asignación de K{selectedIndex + 1}
							</Button>
							<Label htmlFor="hardware-key-test">Prueba de pulsaciones</Label>
							<Input
								id="hardware-key-test"
								readOnly
								value={pressed}
								onKeyDown={event => {
									if (event.key === 'Tab') {
										return;
									}
									event.preventDefault();
									setPressed(
										JSON.stringify({
											key: event.key,
											code: event.code,
											control: event.ctrlKey,
											shift: event.shiftKey,
											alt: event.altKey,
											meta: event.metaKey
										})
									);
								}}
							/>
							<p className="py-2 text-xs text-muted-foreground">
								Recibe eventos de cualquier teclado con esta zona enfocada. Los
								atajos del sistema pueden no aparecer.
							</p>
							<pre className="max-h-64 overflow-auto text-xs">
								{JSON.stringify(
									{device: session?.info, discovery, error, history},
									null,
									2
								)}
							</pre>
						</details>
					</CardContent>
				</Card>
			</section>
		</div>
	);
}
