import {createFileRoute, redirect} from '@tanstack/react-router';
import {useState} from 'react';
import {Button} from '@inelcom/ui';
import {getPortalViewer} from '@/lib/auth/viewer';
import {reviewConsent, decideConsent} from '@/lib/auth/consent';
import {securityHeaders} from '@/lib/security-headers';

export const Route = createFileRoute('/consent')({
	headers: () => securityHeaders('no-store'),
	beforeLoad: async ({location}) => {
		if (!(await getPortalViewer())) {
			throw redirect({href: `/login${location.searchStr}`});
		}
	},
	loader: async ({location}) => {
		const query = location.searchStr.slice(1);
		return {query, review: await reviewConsent({data: {query}})};
	},
	component: ConsentPage,
	errorComponent: () => (
		<main className="mx-auto max-w-lg py-16">
			<h1 className="text-2xl font-bold">
				No se puede autorizar esta conexión
			</h1>
			<p className="mt-3">
				Comprueba tu permiso MCP o vuelve a iniciar la conexión desde tu
				cliente.
			</p>
		</main>
	)
});

function ConsentPage() {
	const {query, review} = Route.useLoaderData();
	const [pending, setPending] = useState(false);
	const [error, setError] = useState('');
	async function decide(accept: boolean) {
		setPending(true);
		setError('');
		try {
			const result = await decideConsent({data: {query, accept}});
			window.location.assign(result.url);
		} catch {
			setError(
				'No se ha podido autorizar. La solicitud puede haber caducado o tu acceso puede haber cambiado.'
			);
			setPending(false);
		}
	}
	return (
		<main className="mx-auto w-full max-w-lg py-16">
			<p className="text-sm text-muted-foreground">{review.email}</p>
			<h1 className="mt-3 text-2xl font-bold">
				Conectar {review.clientName} con SAI
			</h1>
			<p className="mt-4 text-sm">
				Este cliente podrá buscar y leer la base de conocimiento interna de SAI
				con tu cuenta.
			</p>
			<ul className="mt-4 list-disc space-y-2 pl-5 text-sm">
				<li>Acceso de solo lectura a los documentos de SAI.</li>
				{review.scopes.includes('offline_access') && (
					<li>Mantener la conexión mediante renovación de tokens.</li>
				)}
				{review.scopes.includes('profile') ||
				review.scopes.includes('email') ? (
					<li>Compartir tu identidad y correo con el cliente conectado.</li>
				) : null}
			</ul>
			<p className="mt-4 break-all text-sm text-muted-foreground">
				Al continuar volverás a {review.redirectOrigin}.
			</p>
			<p className="mt-4 text-sm">
				El contenido consultado se compartirá con el cliente conectado. Autoriza
				solo clientes que reconozcas. El administrador puede revocar el acceso
				desde el portal.
			</p>
			<div className="mt-8 flex gap-3">
				<Button
					disabled={pending}
					onClick={() => {
						void decide(true);
					}}
				>
					Autorizar conexión
				</Button>
				<Button
					variant="outline"
					disabled={pending}
					onClick={() => {
						void decide(false);
					}}
				>
					Denegar
				</Button>
			</div>
			{error && (
				<p role="alert" className="mt-4 text-sm text-destructive">
					{error}
				</p>
			)}
		</main>
	);
}
