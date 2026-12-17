import {ArrowLeftIcon, UserCircleIcon} from '@phosphor-icons/react';
import {Link, createFileRoute, redirect} from '@tanstack/react-router';
import {useState} from 'react';
import {
	Button,
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle
} from '@inelcom/ui';
import {Alert, AlertDescription} from '@/components/ui/alert';
import {Badge} from '@/components/ui/badge';
import {getPortalViewer} from '@/lib/auth/viewer';
import {securityHeaders} from '@/lib/security-headers';

export const Route = createFileRoute('/account')({
	headers: () => securityHeaders('no-store'),
	beforeLoad: async () => {
		const viewer = await getPortalViewer();
		if (!viewer) {
			throw redirect({to: '/login'});
		}
		return {viewer};
	},
	component: AccountPage
});

function AccountPage() {
	const {viewer} = Route.useRouteContext();
	const [error, setError] = useState('');
	async function signOut() {
		try {
			const response = await fetch('/api/auth/sign-out', {
				method: 'POST',
				headers: {'Content-Type': 'application/json'},
				body: '{}'
			});
			if (!response.ok) {
				setError('No se ha podido cerrar la sesión.');
				return;
			}
			window.location.assign('/');
		} catch {
			setError('No se ha podido conectar.');
		}
	}
	return (
		<main className="mx-auto flex w-full max-w-5xl min-w-0 flex-1 flex-col items-start pt-10 pb-12 sm:pt-16">
			<Button
				variant="link"
				className="mb-6 h-auto p-0 text-muted-foreground"
				render={<Link to="/" />}
			>
				<ArrowLeftIcon aria-hidden="true" />
				Volver al inicio
			</Button>
			<Card className="w-full max-w-xl [--card-spacing:--spacing(6)]">
				<CardHeader className="gap-2">
					<p className="mb-2 flex items-center gap-2 text-xs text-muted-foreground">
						<UserCircleIcon aria-hidden="true" className="size-4" />
						Portal SAI
					</p>
					<CardTitle>
						<h1 className="text-2xl font-bold tracking-tight">Tu cuenta</h1>
					</CardTitle>
					<CardDescription>Gestiona tu acceso al portal SAI.</CardDescription>
				</CardHeader>
				<CardContent className="grid gap-6">
					<dl className="grid gap-4 border-y py-5 text-sm">
						<div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
							<dt className="font-sans text-muted-foreground">Correo</dt>
							<dd className="min-w-0 break-all font-sans font-medium">
								{viewer.email}
							</dd>
						</div>
						<div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
							<dt className="font-sans text-muted-foreground">Rol</dt>
							<dd>
								<Badge variant="outline">
									{viewer.role === 'admin' ? 'Administrador' : 'Miembro'}
								</Badge>
							</dd>
						</div>
					</dl>
					{viewer.role === 'admin' && (
						<Button
							variant="outline"
							className="h-auto min-h-10 w-fit whitespace-normal text-left"
							render={<Link to="/admin" />}
						>
							Administrar invitaciones y miembros
						</Button>
					)}
					<div className="grid gap-3">
						<Button
							className="min-h-10 w-full sm:w-fit"
							variant="outline"
							onClick={signOut}
						>
							Cerrar sesión
						</Button>
						{error && (
							<Alert variant="destructive">
								<AlertDescription>{error}</AlertDescription>
							</Alert>
						)}
					</div>
				</CardContent>
			</Card>
		</main>
	);
}
