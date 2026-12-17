import {
	BooksIcon,
	CheckCircleIcon,
	InfoIcon,
	KeyIcon,
	LifebuoyIcon,
	OpenAiLogoIcon,
	PlugsConnectedIcon,
	ShieldCheckIcon,
	SparkleIcon,
	TerminalWindowIcon,
	WarningCircleIcon
} from '@phosphor-icons/react';
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
	CodeBlock,
	CodeBlockActions,
	CodeBlockContent,
	CodeBlockCopyButton,
	CodeBlockHeader,
	CodeBlockTitle
} from '@inelcom/ui';
import {createFileRoute} from '@tanstack/react-router';
import type {ReactNode} from 'react';
import {
	Accordion,
	AccordionContent,
	AccordionItem,
	AccordionTrigger
} from '@/components/ui/accordion';
import {Alert, AlertDescription, AlertTitle} from '@/components/ui/alert';
import {Badge} from '@/components/ui/badge';
import {Tabs, TabsContent, TabsList, TabsTrigger} from '@/components/ui/tabs';

const MCP_URL = 'https://mcp.sai.pauchiner.dev/mcp';
const CLAUDE_CODE_COMMAND = `claude mcp add --transport http sai-knowledge ${MCP_URL}`;
const CURL_COMMAND =
	'curl -i https://mcp.sai.pauchiner.dev/.well-known/oauth-protected-resource/mcp';

const TOOLS = [
	{
		name: 'search',
		description:
			'Busca entradas por texto, código o pregunta corta y devuelve resultados resumidos.'
	},
	{
		name: 'fetch',
		description:
			'Lee una entrada completa a partir de su id, por ejemplo pio4 o seh1.'
	},
	{
		name: 'list_knowledge',
		description: 'Lista y filtra entradas por tipo o etiqueta.'
	},
	{
		name: 'resolve_term',
		description:
			'Resuelve códigos y alias al id canónico: ORP7 → orp9, SEI1 → seh1.'
	}
];

export const Route = createFileRoute('/ai')({
	component: McpGuide,
	head: () => ({
		meta: [{title: 'AI · Guía MCP · Pauchiner Inelcom'}]
	})
});

function Snippet({label, value}: {label: string; value: string}) {
	return (
		<CodeBlock className="my-3">
			<CodeBlockHeader>
				<CodeBlockTitle>{label}</CodeBlockTitle>
				<CodeBlockActions>
					<CodeBlockCopyButton value={value} />
				</CodeBlockActions>
			</CodeBlockHeader>
			<CodeBlockContent>{value}</CodeBlockContent>
		</CodeBlock>
	);
}

function Step({
	number,
	title,
	children
}: {
	number: number;
	title: string;
	children: ReactNode;
}) {
	return (
		<li className="grid grid-cols-[1.75rem_1fr] gap-3">
			<span className="mt-0.5 flex size-6 items-center justify-center border border-border text-xs text-muted-foreground">
				{number}
			</span>
			<div className="min-w-0">
				<p className="font-medium">{title}</p>
				<div className="text-muted-foreground">{children}</div>
			</div>
		</li>
	);
}

function Section({
	icon,
	title,
	children
}: {
	icon: ReactNode;
	title: string;
	children: ReactNode;
}) {
	return (
		<section className="pt-10">
			<h2 className="flex items-center gap-2 border-b pb-2 text-lg font-bold">
				{icon}
				{title}
			</h2>
			<div className="pt-4">{children}</div>
		</section>
	);
}

function McpGuide() {
	return (
		<main className="mx-auto flex w-full max-w-3xl min-w-0 flex-1 flex-col pt-16 pb-12 text-[0.9375rem] leading-relaxed">
			<header>
				<p className="flex items-center gap-2 text-xs text-muted-foreground">
					<PlugsConnectedIcon /> MCP · Guía de conexión
				</p>
				<h1 className="pt-3 text-2xl font-bold">Conecta SAI Knowledge</h1>
				<p className="pt-3 font-sans text-base text-muted-foreground">
					Consulta la base de conocimiento interna desde Claude o ChatGPT con tu
					cuenta SAI.
				</p>
				<div className="flex gap-2 pt-4">
					<Badge variant="secondary">
						<ShieldCheckIcon />
						Solo lectura
					</Badge>
					<Badge variant="outline">OAuth · acceso por invitación</Badge>
				</div>
			</header>
			<Alert className="mt-6">
				<WarningCircleIcon />
				<AlertTitle>Acceso OAuth por invitación</AlertTitle>
				<AlertDescription>
					Conecta con tu correo de empresa invitado. El administrador debe
					habilitar tu acceso antes de autorizar un cliente.
				</AlertDescription>
			</Alert>
			<Card className="mt-8">
				<CardHeader>
					<CardTitle className="flex items-center gap-2">
						<KeyIcon />
						Datos de conexión
					</CardTitle>
					<CardDescription>
						Usa tu correo invitado y el código recibido por email. No hay
						contraseñas ni claves compartidas que copiar.
					</CardDescription>
				</CardHeader>
				<CardContent>
					<Snippet label="URL del servidor" value={MCP_URL} />
				</CardContent>
			</Card>
			<Tabs defaultValue="claude" className="pt-10">
				<TabsList className="w-full">
					<TabsTrigger value="claude">
						<SparkleIcon />
						Claude
					</TabsTrigger>
					<TabsTrigger value="chatgpt">
						<OpenAiLogoIcon />
						ChatGPT
					</TabsTrigger>
				</TabsList>
				{['claude', 'chatgpt'].map(client => (
					<TabsContent key={client} value={client} className="pt-4">
						<Alert>
							<CheckCircleIcon />
							<AlertTitle>Conexión con tu cuenta SAI</AlertTitle>
							<AlertDescription>
								El cliente te redirigirá al portal para iniciar sesión y
								autorizar el acceso.
							</AlertDescription>
						</Alert>
						<ol className="flex flex-col gap-5 pt-5">
							<Step number={1} title="Añade un servidor MCP personalizado">
								Abre la configuración de conectores o aplicaciones de{' '}
								{client === 'claude' ? 'Claude' : 'ChatGPT'} y añade un servidor
								remoto. La opción depende de tu plan y de los permisos del
								espacio de trabajo.
							</Step>
							<Step number={2} title="Configura la URL y OAuth">
								<Snippet label="URL del servidor" value={MCP_URL} />
								Selecciona OAuth si el cliente pide un método de autenticación.
							</Step>
							<Step number={3} title="Inicia sesión en SAI">
								Utiliza el mismo correo que recibió la invitación. Introduce el
								código de acceso que recibirás por email.
							</Step>
							<Step number={4} title="Revisa y autoriza">
								Comprueba el nombre del cliente, el dominio de retorno y los
								permisos de solo lectura antes de autorizar.
							</Step>
							<Step number={5} title="Activa el conector">
								Selecciona SAI Knowledge en tu conversación y prueba una
								consulta de la base de conocimiento.
							</Step>
						</ol>
					</TabsContent>
				))}
			</Tabs>
			<Section icon={<TerminalWindowIcon />} title="Claude Code">
				<Snippet label="Terminal" value={CLAUDE_CODE_COMMAND} />
				<p className="mt-3 text-muted-foreground">
					Completa la autorización desde la gestión de servidores MCP de tu
					cliente.
				</p>
			</Section>
			<Section icon={<BooksIcon />} title="Herramientas">
				<div className="grid gap-3 sm:grid-cols-2">
					{TOOLS.map(tool => (
						<Card key={tool.name}>
							<CardHeader>
								<CardTitle>{tool.name}</CardTitle>
								<CardDescription>{tool.description}</CardDescription>
							</CardHeader>
						</Card>
					))}
				</div>
				<p className="mt-3 text-sm text-muted-foreground">
					Además, get_profile identifica la cuenta conectada. Todas las
					herramientas son de solo lectura.
				</p>
			</Section>
			<Section icon={<LifebuoyIcon />} title="Problemas frecuentes">
				<Accordion>
					<AccordionItem value="401">
						<AccordionTrigger>
							El cliente solicita conectar de nuevo
						</AccordionTrigger>
						<AccordionContent>
							Vuelve a autorizar la conexión. Si se ha revocado tu permiso, el
							administrador debe restaurarlo antes; las conexiones anteriores no
							se reactivan.
						</AccordionContent>
					</AccordionItem>
					<AccordionItem value="email">
						<AccordionTrigger>No recibo el código</AccordionTrigger>
						<AccordionContent>
							Comprueba el correo y la carpeta de spam. Solo las cuentas
							invitadas y activas reciben códigos. Pide al administrador que
							revise tu invitación.
						</AccordionContent>
					</AccordionItem>
					<AccordionItem value="health">
						<AccordionTrigger>
							Comprobar la configuración pública
						</AccordionTrigger>
						<AccordionContent>
							<Snippet label="Terminal" value={CURL_COMMAND} />
						</AccordionContent>
					</AccordionItem>
				</Accordion>
			</Section>
			<Alert className="mt-10">
				<InfoIcon />
				<AlertTitle>Contenido interno</AlertTitle>
				<AlertDescription>
					El contenido consultado se comparte con el cliente conectado. Utiliza
					las cuentas y clientes previstos para este experimento.
				</AlertDescription>
			</Alert>
		</main>
	);
}
