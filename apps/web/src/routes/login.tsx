import {ArrowLeftIcon, SignInIcon} from '@phosphor-icons/react';
import {z} from 'zod';
import {Link, createFileRoute} from '@tanstack/react-router';
import {useState} from 'react';
import type {FormEvent} from 'react';
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
	Button
} from '@inelcom/ui';
import {Alert, AlertDescription} from '@/components/ui/alert';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {securityHeaders} from '@/lib/security-headers';

export const Route = createFileRoute('/login')({
	headers: () => securityHeaders('no-store'),
	component: LoginPage
});

function LoginPage() {
	const [email, setEmail] = useState('');
	const [code, setCode] = useState('');
	const [codeSent, setCodeSent] = useState(false);
	const [pending, setPending] = useState(false);
	const [error, setError] = useState('');

	async function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setPending(true);
		setError('');
		try {
			const parameters = new URLSearchParams(window.location.search);
			const oauthQuery = parameters.has('sig')
				? parameters.toString()
				: undefined;
			const response = await fetch(
				codeSent
					? '/api/auth/sign-in/email-otp'
					: '/api/auth/email-otp/send-verification-otp',
				{
					method: 'POST',
					headers: {'Content-Type': 'application/json'},
					body: JSON.stringify(
						codeSent
							? {
									email,
									otp: code,
									...(oauthQuery ? {oauth_query: oauthQuery} : {})
								}
							: {email, type: 'sign-in'}
					)
				}
			);
			if (!response.ok) {
				setError(
					codeSent
						? 'No se ha podido iniciar sesión. Comprueba el código y tu invitación.'
						: 'No se ha podido enviar el código. Inténtalo más tarde.'
				);
				return;
			}
			if (codeSent) {
				const result = z
					.object({url: z.string().optional()})
					.parse(await response.json());
				window.location.assign(result.url || '/account');
				return;
			}
			setCodeSent(true);
		} catch {
			setError('No se ha podido conectar. Inténtalo de nuevo.');
		} finally {
			setPending(false);
		}
	}

	return (
		<main className="mx-auto flex w-full max-w-5xl min-w-0 flex-1 flex-col items-center pt-10 pb-12 sm:pt-16">
			<Button
				variant="link"
				className="mb-6 h-auto p-0 text-muted-foreground"
				render={<Link to="/" />}
			>
				<ArrowLeftIcon aria-hidden="true" />
				Volver al inicio
			</Button>
			<Card className="w-full max-w-md [--card-spacing:--spacing(6)]">
				<CardHeader className="gap-2">
					<p className="mb-2 flex items-center gap-2 text-xs text-muted-foreground">
						<SignInIcon aria-hidden="true" className="size-4" />
						Portal SAI
					</p>
					<CardTitle>
						<h1 className="text-2xl font-bold tracking-tight">Acceder</h1>
					</CardTitle>
					<CardDescription>
						Acceso por invitación. Las herramientas públicas no requieren
						iniciar sesión.
					</CardDescription>
				</CardHeader>
				<CardContent>
					<form className="grid gap-5" onSubmit={submit}>
						<div className="grid gap-2">
							<Label htmlFor="login-email">Correo electrónico</Label>
							<Input
								className="h-10 font-sans text-base md:text-sm"
								id="login-email"
								placeholder="nombre@inelcom.es"
								type="email"
								autoComplete="email"
								required
								value={email}
								disabled={pending || codeSent}
								onChange={event =>
									setEmail(event.target.value.trim().toLowerCase())
								}
							/>
						</div>
						{codeSent && (
							<>
								<Alert>
									<AlertDescription>
										Si tienes acceso, recibirás un código que caduca en 5
										minutos.
									</AlertDescription>
								</Alert>
								<div className="grid gap-2">
									<Label htmlFor="login-code">Código de acceso</Label>
									<Input
										className="h-10 text-base tracking-[0.3em] tabular-nums md:text-base"
										id="login-code"
										autoComplete="one-time-code"
										inputMode="numeric"
										pattern="[0-9]{6}"
										maxLength={6}
										required
										value={code}
										disabled={pending}
										onChange={event => setCode(event.target.value)}
									/>
								</div>
							</>
						)}
						{error && (
							<Alert variant="destructive">
								<AlertDescription>{error}</AlertDescription>
							</Alert>
						)}
						<div className="grid gap-2 pt-1">
							<Button className="h-10" type="submit" disabled={pending}>
								{pending
									? 'Procesando…'
									: codeSent
										? 'Iniciar sesión'
										: 'Enviar código'}
							</Button>
							{codeSent && (
								<Button
									type="button"
									className="h-auto min-h-10 whitespace-normal py-2"
									variant="ghost"
									disabled={pending}
									onClick={() => {
										setCodeSent(false);
										setCode('');
										setError('');
									}}
								>
									Volver a enviar o cambiar correo
								</Button>
							)}
						</div>
					</form>
				</CardContent>
			</Card>
		</main>
	);
}
