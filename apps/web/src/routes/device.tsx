import {
	KeyboardIcon,
	LinkBreakIcon,
	PlugsConnectedIcon
} from '@phosphor-icons/react';
import {Button} from '@inelcom/ui';
import {createFileRoute} from '@tanstack/react-router';
import {useEffect, useRef, useState} from 'react';
import {connectSayo} from '@/lib/sayo/adapter';
import {redactSayoDiagnostic} from '@/lib/sayo/diagnostics';
import {SayoControls} from '@/components/sayo-controls';
import {Badge} from '@/components/ui/badge';

export const Route = createFileRoute('/device')({
	component: DevicePage,
	head: () => ({meta: [{title: 'Device lab · Pauchiner Inelcom'}]})
});
type Session = Awaited<ReturnType<typeof connectSayo>>;
function DevicePage() {
	const [session, setSession] = useState<Session | null>(null);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState('');
	const activeSession = useRef<Session | null>(null);
	const mounted = useRef(true);
	const connecting = useRef(false);
	useEffect(() => {
		mounted.current = true;
		return () => {
			mounted.current = false;
			void activeSession.current?.close().catch(() => undefined);
		};
	}, []);
	const toggleConnection = async () => {
		if (connecting.current) {
			return;
		}
		connecting.current = true;
		setBusy(true);
		setError('');
		const previous = activeSession.current;
		try {
			if (previous) {
				activeSession.current = null;
				setSession(null);
				await previous.close();
			} else {
				const connection = await connectSayo(() => {
					activeSession.current = null;
					if (mounted.current) {
						setSession(null);
						setError(
							'El teclado se ha desconectado. Comprueba el cable y vuelve a conectar.'
						);
					}
				});
				if (!mounted.current) {
					await connection.close();
					return;
				}
				activeSession.current = connection;
				setSession(connection);
			}
		} catch (failure) {
			if (mounted.current) {
				setError(
					failure instanceof Error
						? redactSayoDiagnostic(failure.message)
						: 'No se pudo conectar el teclado.'
				);
			}
		} finally {
			connecting.current = false;
			if (mounted.current) {
				setBusy(false);
			}
		}
	};
	return (
		<main className="relative isolate mx-auto flex w-full max-w-6xl min-w-0 flex-1 flex-col pt-16 pb-12 text-sm">
			<div
				aria-hidden="true"
				className="bg-dot pointer-events-none absolute inset-x-0 top-0 -z-10 h-72"
			/>
			<header className="flex flex-wrap items-end justify-between gap-5 border-b pb-6">
				<div>
					<div className="flex items-center gap-2 text-xs text-muted-foreground">
						<KeyboardIcon className="size-4" />
						Herramientas internas / hardware
					</div>
					<h1 className="pt-3 text-2xl font-bold tracking-tight">
						Sayo device lab
					</h1>
					<p className="max-w-xl pt-2 text-xs leading-relaxed text-muted-foreground">
						Tu teclado, a tu manera. Selecciona una tecla y dale su color.
					</p>
				</div>
				<div className="flex items-center gap-2">
					<Badge variant={session ? 'default' : 'outline'}>
						{session ? 'Conectado' : 'Sin conexión'}
					</Badge>
					<Button
						disabled={busy}
						onClick={() => void toggleConnection()}
						size="sm"
						variant={session ? 'outline' : 'default'}
					>
						{session ? <LinkBreakIcon /> : <PlugsConnectedIcon />}
						{busy
							? 'Conectando…'
							: session
								? 'Desconectar'
								: 'Conectar teclado'}
					</Button>
				</div>
			</header>
			{error && (
				<div
					role="alert"
					className="mt-4 border border-destructive/30 bg-destructive/5 p-3"
				>
					<p>
						{error.includes('RX:')
							? 'No se pudo conectar el teclado. Inténtalo de nuevo.'
							: error}
					</p>
					<details className="mt-2 text-xs">
						<summary>Detalles</summary>
						<p className="break-all pt-2">{redactSayoDiagnostic(error)}</p>
					</details>
				</div>
			)}
			<SayoControls key={session ? 'connected' : 'preview'} session={session} />
			<p className="pt-8 text-xs text-muted-foreground">
				Conexión USB desde Chrome o Edge · HTTPS o localhost
			</p>
		</main>
	);
}
