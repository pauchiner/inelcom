import {
	ArrowLeftIcon,
	ArrowsClockwiseIcon,
	UsersIcon
} from '@phosphor-icons/react';
import {
	Link,
	createFileRoute,
	redirect,
	useRouter
} from '@tanstack/react-router';
import {useState} from 'react';
import type {FormEvent} from 'react';
import {
	Button,
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle
} from '@inelcom/ui';
import {Alert, AlertDescription} from '@/components/ui/alert';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {Badge} from '@/components/ui/badge';
import {getPortalViewer} from '@/lib/auth/viewer';
import {
	cancelInvitation,
	changeMemberAccess,
	getAdminSnapshot,
	inviteMember,
	resendInvitation
} from '@/lib/auth/admin';
import {securityHeaders} from '@/lib/security-headers';

export const Route = createFileRoute('/admin')({
	headers: () => securityHeaders('no-store'),
	beforeLoad: async () => {
		const viewer = await getPortalViewer();
		if (!viewer) {
			throw redirect({to: '/login'});
		}
		if (viewer.role !== 'admin') {
			throw redirect({to: '/account'});
		}
	},
	loader: () => getAdminSnapshot(),
	component: AdminPage,
	errorComponent: () => (
		<main className="mx-auto w-full max-w-5xl min-w-0 pt-10 pb-12 sm:pt-16">
			<Alert variant="destructive">
				<AlertDescription>
					Administración no disponible. Comprueba tu sesión y vuelve a cargar la
					página.
				</AlertDescription>
			</Alert>
		</main>
	)
});

const invitationLabels: Record<string, string> = {
	pending: 'Pendiente',
	accepted: 'Aceptada',
	cancelled: 'Cancelada',
	expired: 'Caducada'
};
const auditLabels: Record<string, string> = {
	invited: 'Invitación creada o reenviada',
	invitation_cancelled: 'Invitación cancelada',
	invitation_accepted: 'Invitación aceptada',
	disabled: 'Miembro desactivado',
	mcp_revoked: 'Acceso MCP revocado',
	mcp_restored: 'Permiso MCP restaurado'
};

function displayDate(value: string) {
	return new Date(value).toLocaleString('es-ES', {
		timeZone: 'Europe/Madrid',
		dateStyle: 'short',
		timeStyle: 'short'
	});
}

function AdminPage() {
	const snapshot = Route.useLoaderData();
	const router = useRouter();
	const [email, setEmail] = useState('');
	const [busy, setBusy] = useState(false);
	const [message, setMessage] = useState('');
	const [failed, setFailed] = useState(false);
	const [confirmation, setConfirmation] = useState<{
		label: string;
		run: () => Promise<unknown>;
	} | null>(null);
	async function run(operation: () => Promise<unknown>, success: string) {
		setBusy(true);
		setMessage('');
		setFailed(false);
		try {
			const result = await operation();
			if (
				result &&
				typeof result === 'object' &&
				'delivered' in result &&
				result.delivered === false
			) {
				setFailed(true);
				setMessage(
					'La invitación se ha guardado, pero el correo no se ha podido enviar. Usa Reenviar para volver a intentarlo.'
				);
			} else {
				setMessage(success);
			}
		} catch (error) {
			setFailed(true);
			setMessage(
				error instanceof Error
					? error.message
					: 'No se ha podido completar la operación.'
			);
		} finally {
			setConfirmation(null);
			try {
				await router.invalidate();
			} catch {
				setFailed(true);
				setMessage(
					'Vuelve a cargar la página para comprobar el estado actualizado.'
				);
			}
			setBusy(false);
		}
	}
	function invite(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		void run(
			() => inviteMember({data: {email: email.trim()}}),
			'Invitación guardada y correo enviado.'
		);
	}
	return (
		<main className="mx-auto w-full max-w-5xl min-w-0 pt-10 pb-12 sm:pt-16">
			<Button
				variant="link"
				className="mb-6 h-auto p-0 text-muted-foreground"
				render={<Link to="/account" />}
			>
				<ArrowLeftIcon aria-hidden="true" />
				Tu cuenta
			</Button>
			<div className="flex flex-wrap items-end justify-between gap-4 border-b pb-6">
				<div>
					<p className="flex items-center gap-2 text-xs text-muted-foreground">
						<UsersIcon aria-hidden="true" className="size-4" />
						Portal SAI
					</p>
					<h1 className="mt-3 text-3xl font-bold tracking-tight max-sm:text-2xl">
						Administración
					</h1>
					<p className="mt-3 max-w-2xl font-sans text-sm/relaxed text-muted-foreground">
						Gestiona invitaciones, miembros y acceso a la base de conocimiento.
					</p>
				</div>
				<Button
					variant="outline"
					disabled={busy}
					onClick={() => {
						void run(async () => {}, 'Datos actualizados.');
					}}
				>
					<ArrowsClockwiseIcon aria-hidden="true" />
					Actualizar
				</Button>
			</div>
			{message && (
				<Alert className="mt-6" variant={failed ? 'destructive' : 'default'}>
					<AlertDescription>{message}</AlertDescription>
				</Alert>
			)}
			{confirmation && (
				<Alert className="mt-6" variant="destructive">
					<AlertDescription>
						<p>{confirmation.label}</p>
						<div className="mt-3 flex flex-wrap gap-2">
							<Button
								disabled={busy}
								onClick={() => {
									void run(confirmation.run, 'Cambio aplicado.');
								}}
							>
								Confirmar cambio
							</Button>
							<Button
								variant="outline"
								disabled={busy}
								onClick={() => setConfirmation(null)}
							>
								Volver
							</Button>
						</div>
					</AlertDescription>
				</Alert>
			)}
			<section className="mt-10 min-w-0">
				<h2 className="mb-4 border-b pb-3 text-lg font-bold">
					Invitar a un compañero
				</h2>
				<Card>
					<CardHeader>
						<CardTitle className="text-base font-bold">
							Enviar una invitación
						</CardTitle>
						<CardDescription>
							Añade un compañero al portal y a la base de conocimiento.
						</CardDescription>
					</CardHeader>
					<CardContent>
						<form
							onSubmit={invite}
							className="flex flex-col gap-3 sm:flex-row sm:items-end"
						>
							<div className="min-w-0 flex-1">
								<Label htmlFor="invite-email">Correo de empresa</Label>
								<Input
									className="mt-2 h-10 font-sans text-base md:text-sm"
									id="invite-email"
									type="email"
									placeholder="nombre@inelcom.es"
									autoComplete="off"
									required
									value={email}
									disabled={busy}
									onChange={event => setEmail(event.target.value)}
								/>
							</div>
							<Button className="h-10" type="submit" disabled={busy}>
								{busy ? 'Procesando…' : 'Enviar invitación'}
							</Button>
						</form>
					</CardContent>
				</Card>
				<p className="mt-3 font-sans text-xs/relaxed text-muted-foreground">
					Solo inelcom.es y csdmail.inelcom.es. La invitación caduca en 7 días y
					concede acceso al portal y permiso MCP tras verificar el correo.
				</p>
			</section>
			<section className="mt-10 min-w-0">
				<h2 className="mb-4 border-b pb-3 text-lg font-bold">{`Invitaciones (${snapshot.invitations.length})`}</h2>
				{snapshot.invitations.length === 0 ? (
					<p className="border border-dashed px-4 py-8 font-sans text-sm text-muted-foreground">
						Todavía no hay invitaciones.
					</p>
				) : (
					<div className="min-w-0 overflow-x-auto border bg-card">
						<table className="w-full text-left text-xs/relaxed">
							<caption className="sr-only">Invitaciones del portal</caption>
							<thead>
								<tr className="border-b bg-muted/30">
									<th
										scope="col"
										className="p-3 font-medium text-muted-foreground"
									>
										Correo
									</th>
									<th
										scope="col"
										className="p-3 font-medium text-muted-foreground"
									>
										Estado
									</th>
									<th
										scope="col"
										className="p-3 font-medium text-muted-foreground"
									>
										Caduca
									</th>
									<th
										scope="col"
										className="p-3 font-medium text-muted-foreground"
									>
										Acciones
									</th>
								</tr>
							</thead>
							<tbody>
								{snapshot.invitations.map(invitation => (
									<tr key={invitation.id} className="border-b last:border-b-0">
										<td className="p-3">{invitation.email}</td>
										<td className="p-3">
											<Badge variant="outline">
												{invitationLabels[invitation.status] ??
													invitation.status}
											</Badge>
										</td>
										<td className="whitespace-nowrap p-3">
											{displayDate(invitation.expiresAt)}
										</td>
										<td className="p-3">
											<div className="flex gap-2">
												{['pending', 'expired'].includes(invitation.status) && (
													<>
														<Button
															size="sm"
															variant="outline"
															disabled={busy}
															onClick={() => {
																void run(
																	() =>
																		resendInvitation({
																			data: {id: invitation.id}
																		}),
																	'Invitación renovada y correo enviado.'
																);
															}}
														>
															Reenviar
														</Button>
														<Button
															size="sm"
															variant="outline"
															disabled={busy}
															onClick={() =>
																setConfirmation({
																	label: `¿Cancelar la invitación de ${invitation.email}?`,
																	run: () =>
																		cancelInvitation({
																			data: {id: invitation.id}
																		})
																})
															}
														>
															Cancelar
														</Button>
													</>
												)}
											</div>
										</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>
				)}
				<p className="mt-3 font-sans text-xs/relaxed text-muted-foreground">
					Se muestran las 200 invitaciones más recientes. El estado indica la
					aceptación, no la entrega del correo.
				</p>
			</section>
			<section className="mt-10 min-w-0">
				<h2 className="mb-4 border-b pb-3 text-lg font-bold">{`Miembros (${snapshot.members.length})`}</h2>
				<div className="min-w-0 overflow-x-auto border bg-card">
					<table className="w-full text-left text-xs/relaxed">
						<caption className="sr-only">Miembros y permisos de acceso</caption>
						<thead>
							<tr className="border-b bg-muted/30">
								<th
									scope="col"
									className="p-3 font-medium text-muted-foreground"
								>
									Correo
								</th>
								<th
									scope="col"
									className="p-3 font-medium text-muted-foreground"
								>
									Portal
								</th>
								<th
									scope="col"
									className="p-3 font-medium text-muted-foreground"
								>
									MCP
								</th>
								<th
									scope="col"
									className="p-3 font-medium text-muted-foreground"
								>
									Acciones
								</th>
							</tr>
						</thead>
						<tbody>
							{snapshot.members.map(member => (
								<tr key={member.userId} className="border-b last:border-b-0">
									<td className="p-3">
										{member.email}
										{member.role === 'admin' && (
											<span className="ml-2 text-xs text-muted-foreground">
												Administrador
											</span>
										)}
									</td>
									<td className="p-3">
										{member.status === 'active' ? 'Activo' : 'Desactivado'}
									</td>
									<td className="p-3">
										{member.allowed && member.status === 'active'
											? 'Permitido'
											: 'Revocado'}
									</td>
									<td className="p-3">
										{member.role !== 'admin' && member.status === 'active' && (
											<div className="flex flex-wrap gap-2">
												<Button
													size="sm"
													variant="outline"
													disabled={busy}
													onClick={() =>
														setConfirmation({
															label: member.allowed
																? `¿Revocar el acceso MCP de ${member.email}? Tendrá que volver a conectar sus clientes.`
																: `¿Restaurar el permiso MCP de ${member.email}? Tendrá que autorizar una nueva conexión.`,
															run: () =>
																changeMemberAccess({
																	data: {
																		userId: member.userId,
																		action: member.allowed
																			? 'revoke'
																			: 'restore'
																	}
																})
														})
													}
												>
													{member.allowed ? 'Revocar MCP' : 'Restaurar MCP'}
												</Button>
												<Button
													size="sm"
													variant="outline"
													disabled={busy}
													onClick={() =>
														setConfirmation({
															label: `¿Desactivar a ${member.email}? Se cerrarán sus sesiones y perderá el acceso al portal y a MCP.`,
															run: () =>
																changeMemberAccess({
																	data: {
																		userId: member.userId,
																		action: 'disable'
																	}
																})
														})
													}
												>
													Desactivar
												</Button>
											</div>
										)}
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
				<p className="mt-3 font-sans text-xs/relaxed text-muted-foreground">
					Hasta 200 miembros. Restaurar un permiso nunca reactiva conexiones
					OAuth anteriores. La integración de estos controles con el endpoint
					MCP está pendiente.
				</p>
			</section>
			<section className="mt-10 min-w-0">
				<h2 className="mb-4 border-b pb-3 text-lg font-bold">
					Actividad reciente
				</h2>
				{snapshot.audit.length === 0 ? (
					<p className="border border-dashed px-4 py-8 font-sans text-sm text-muted-foreground">
						No hay actividad registrada.
					</p>
				) : (
					<ul className="divide-y border bg-card px-4">
						{snapshot.audit.map(entry => (
							<li key={entry.id} className="break-words py-4 font-sans text-sm">
								<p>
									{auditLabels[entry.action] ?? entry.action}
									{entry.subject && ` · ${entry.subject}`}
								</p>
								<p className="mt-1 text-xs text-muted-foreground">
									{displayDate(entry.createdAt)} ·{' '}
									{entry.actor ?? 'Cuenta eliminada'}
								</p>
							</li>
						))}
					</ul>
				)}
			</section>
		</main>
	);
}
