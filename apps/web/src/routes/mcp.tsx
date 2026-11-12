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

const MCP_URL = 'https://sai-knowledge-mcp.calmgamessuport.workers.dev/mcp';
const TOKEN_PLACEHOLDER = '<token-de-prueba>';

const CLAUDE_CODE_COMMAND = `claude mcp add --transport http sai-knowledge \\
  ${MCP_URL} \\
  --header "X-API-Key: ${TOKEN_PLACEHOLDER}"`;

const CURL_COMMAND = `curl -s ${MCP_URL} \\
  -H "X-API-Key: ${TOKEN_PLACEHOLDER}" \\
  -H "Content-Type: application/json" \\
  -H "Accept: application/json, text/event-stream" \\
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"test","version":"1.0"}}}'`;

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

export const Route = createFileRoute('/mcp')({
	component: McpGuide,
	head: () => ({
		meta: [{title: 'Guía MCP · Pauchiner Inelcom'}]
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
			<span className="mt-0.5 flex size-6 items-center justify-center border border-border text-[0.6875rem] text-muted-foreground">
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
		<div>
			<main className="mx-auto flex w-full max-w-3xl min-w-0 flex-1 flex-col pt-12 pb-12 text-sm leading-loose">
				<header>
					<div className="flex items-center gap-2 text-xs text-muted-foreground">
						<PlugsConnectedIcon className="size-4" />
						MCP · Guía de conexión
					</div>
					<h1 className="pt-3 text-2xl font-bold">Conecta SAI Knowledge</h1>
					<p className="max-w-xl pt-2 text-muted-foreground">
						La base de conocimiento de SAI como servidor MCP remoto. Sirve para
						consultar hardware, software, red, servicios, procedimientos y
						proyectos desde Claude. ChatGPT llegará con OAuth; la guía incluye
						los pasos y la limitación actual.
					</p>
					<div className="flex flex-wrap gap-2 pt-4">
						<Badge variant="secondary">
							<SparkleIcon />
							Claude · disponible
						</Badge>
						<Badge variant="outline">
							<OpenAiLogoIcon />
							ChatGPT · requiere OAuth
						</Badge>
						<Badge variant="outline">
							<ShieldCheckIcon />
							Solo lectura
						</Badge>
					</div>
				</header>

				<Card className="mt-8">
					<CardHeader>
						<CardTitle className="flex items-center gap-2">
							<KeyIcon />
							Datos de conexión
						</CardTitle>
						<CardDescription>
							Entorno de pruebas. La URL y la credencial son las mismas para
							cualquier cliente MCP.
						</CardDescription>
					</CardHeader>
					<CardContent className="grid gap-2 sm:grid-cols-2">
						<div>
							<p className="text-xs text-muted-foreground">Endpoint</p>
							<Snippet label="URL" value={MCP_URL} />
						</div>
						<div>
							<p className="text-xs text-muted-foreground">Autenticación</p>
							<Snippet label="X-API-Key" value={TOKEN_PLACEHOLDER} />
						</div>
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

					<TabsContent value="claude" className="pt-4">
						<Alert className="border-green-500/30">
							<CheckCircleIcon className="text-green-600" />
							<AlertTitle>Disponible hoy</AlertTitle>
							<AlertDescription>
								Claude permite cabeceras fijas en conectores personalizados, así
								que este servidor funciona sin cambios.
							</AlertDescription>
						</Alert>

						<ol className="flex flex-col gap-5 pt-5">
							<Step number={1} title="Abre los conectores">
								En Claude web o Desktop: <strong>Customize → Connectors</strong>
								. En Team y Enterprise, un Owner debe añadirlo antes desde{' '}
								<strong>
									Organization settings → Connectors → Add → Custom → Web
								</strong>
								.
							</Step>
							<Step number={2} title="Añade un conector personalizado">
								Pulsa <strong>+ Add</strong> y elige{' '}
								<strong>Add custom connector</strong>.
							</Step>
							<Step number={3} title="Rellena los datos">
								<p>
									Nombre: <code>SAI Knowledge</code>
								</p>
								<p>URL del servidor:</p>
								<Snippet label="URL del servidor" value={MCP_URL} />
							</Step>
							<Step number={4} title="Configura la autenticación">
								<p>
									Elige <strong>No sign in</strong> y añade una cabecera fija:
								</p>
								<ul className="list-inside list-disc pt-1">
									<li>
										Nombre: <code>X-API-Key</code>
									</li>
									<li>
										Valor: <code>{TOKEN_PLACEHOLDER}</code>
									</li>
								</ul>
								<p className="pt-1">
									El token de pruebas se pide a Pau o se copia de{' '}
									<code>apps/mcp/.dev.vars</code>. No lo subas a Git.
								</p>
							</Step>
							<Step number={5} title="Actívalo en la conversación">
								Termina con <strong>Add</strong> y, dentro del chat, abre{' '}
								<strong>+ → Connectors</strong> y activa{' '}
								<strong>SAI Knowledge</strong>.
							</Step>
						</ol>

						<div className="mt-6 border-t pt-4">
							<h3 className="flex items-center gap-2 font-medium">
								<TerminalWindowIcon />
								Claude Code
							</h3>
							<p className="pt-1 text-muted-foreground">
								Si usas el CLI, añade el servidor con la misma cabecera:
							</p>
							<Snippet label="Terminal" value={CLAUDE_CODE_COMMAND} />
						</div>

						<div className="mt-4">
							<h3 className="font-medium">Compruébalo</h3>
							<p className="text-muted-foreground">
								Pregunta «¿Qué modelo es el ORP9?» o «Resuelve el código SEI1».
								Claude debería llamar a <code>search</code> o{' '}
								<code>resolve_term</code> y citar la entrada.
							</p>
						</div>
					</TabsContent>

					<TabsContent value="chatgpt" className="pt-4">
						<Alert className="border-amber-500/40">
							<WarningCircleIcon className="text-amber-600" />
							<AlertTitle>Bloqueado por la autenticación</AlertTitle>
							<AlertDescription>
								ChatGPT no permite cabeceras HTTP fijas en conectores
								personalizados. Este servidor pide <code>X-API-Key</code>, así
								que la conexión devuelve <code>401</code>. Para usarlo hace
								falta OAuth (pendiente) o un proxy que inyecte la cabecera.
							</AlertDescription>
						</Alert>

						<p className="pt-4 text-muted-foreground">
							Disponibilidad: ChatGPT web con plan Business, Enterprise o Edu.
							En Pro solo se permiten conectores de lectura. No está disponible
							en móvil.
						</p>

						<ol className="flex flex-col gap-5 pt-5">
							<Step number={1} title="Abre Plugins">
								Entra en{' '}
								<a
									className="underline underline-offset-4"
									href="https://chatgpt.com/plugins"
									rel="noreferrer"
									target="_blank"
								>
									chatgpt.com/plugins
								</a>
								.
							</Step>
							<Step number={2} title="Añade el servidor">
								Pulsa el botón <strong>+</strong> y elige{' '}
								<strong>Add custom MCP server</strong>.
							</Step>
							<Step number={3} title="Rellena nombre y conexión">
								<p>
									Nombre: <code>SAI Knowledge</code>
								</p>
								<p>URL del servidor:</p>
								<Snippet label="URL del servidor" value={MCP_URL} />
							</Step>
							<Step number={4} title="Configura la autenticación">
								Elige OAuth cuando el servidor lo soporte. Hoy no hay forma de
								enviar <code>X-API-Key</code> desde ChatGPT, así que este paso
								falla con la credencial compartida.
							</Step>
							<Step number={5} title="Crea el plugin">
								Acepta el aviso de riesgo y pulsa{' '}
								<strong>Create as a plugin</strong>. Revisa las herramientas
								detectadas.
							</Step>
							<Step number={6} title="Úsalo en el chat">
								Escribe <code>@</code> en el cuadro de texto y elige{' '}
								<strong>SAI Knowledge</strong>.
							</Step>
						</ol>

						<Alert className="mt-5">
							<InfoIcon />
							<AlertTitle>Alternativa temporal</AlertTitle>
							<AlertDescription>
								Un proxy delante del Worker puede añadir <code>X-API-Key</code>{' '}
								a cada petición. Sirve para probar, pero no sustituye a OAuth en
								producción.
							</AlertDescription>
						</Alert>
					</TabsContent>
				</Tabs>

				<Section icon={<BooksIcon />} title="Herramientas">
					<p className="text-muted-foreground">
						El servidor expone cuatro herramientas de solo lectura. No crea ni
						modifica entradas.
					</p>
					<div className="grid gap-3 pt-4 sm:grid-cols-2">
						{TOOLS.map(tool => (
							<Card key={tool.name} size="sm">
								<CardHeader>
									<CardTitle className="font-mono text-xs">
										{tool.name}
									</CardTitle>
									<CardDescription>{tool.description}</CardDescription>
								</CardHeader>
							</Card>
						))}
					</div>
				</Section>

				<Section icon={<LifebuoyIcon />} title="Problemas frecuentes">
					<Accordion>
						<AccordionItem value="401">
							<AccordionTrigger>401 Unauthorized</AccordionTrigger>
							<AccordionContent>
								Falta la cabecera <code>X-API-Key</code> o el valor no es
								válido. El valor es base64 de <code>usuario:contraseña</code>.
								Cópialo tal cual. El servidor también acepta el prefijo{' '}
								<code>Basic </code>.
							</AccordionContent>
						</AccordionItem>
						<AccordionItem value="tools">
							<AccordionTrigger>
								Claude conecta pero no usa las herramientas
							</AccordionTrigger>
							<AccordionContent>
								Activa el conector para esa conversación desde{' '}
								<strong>+ → Connectors</strong>. Si sigue sin aparecer, elimina
								el conector y vuelve a añadirlo con la URL y la cabecera
								correctas.
							</AccordionContent>
						</AccordionItem>
						<AccordionItem value="icon">
							<AccordionTrigger>
								El icono de Claude no es el de Inelcom
							</AccordionTrigger>
							<AccordionContent>
								Claude ignora <code>serverInfo.icons</code> en conectores
								personalizados y usa el favicon del dominio. En{' '}
								<code>workers.dev</code> eso muestra el icono de Cloudflare.
								Para garantizar la marca hace falta un dominio propio, por
								ejemplo <code>mcp.inelcom.es</code>.
							</AccordionContent>
						</AccordionItem>
						<AccordionItem value="chatgpt">
							<AccordionTrigger>ChatGPT no conecta</AccordionTrigger>
							<AccordionContent>
								Es la limitación de autenticación: ChatGPT no envía cabeceras
								fijas. Necesita OAuth o un proxy que añada{' '}
								<code>X-API-Key</code>. No es un problema de la URL ni del
								servidor.
							</AccordionContent>
						</AccordionItem>
						<AccordionItem value="health">
							<AccordionTrigger>¿Cómo compruebo el servidor?</AccordionTrigger>
							<AccordionContent>
								<p>
									<code>/healthz</code> responde sin credencial. Para probar
									MCP, usa este <code>curl</code>:
								</p>
								<Snippet label="Terminal" value={CURL_COMMAND} />
							</AccordionContent>
						</AccordionItem>
						<AccordionItem value="token">
							<AccordionTrigger>¿Dónde está el token?</AccordionTrigger>
							<AccordionContent>
								En <code>apps/mcp/.dev.vars</code> o pídelo a Pau. Es una
								credencial compartida de pruebas: no la publiques ni la
								commitees. Para rotarla, cambia el secreto{' '}
								<code>TEST_AUTH_PASSWORD</code> en el Worker.
							</AccordionContent>
						</AccordionItem>
					</Accordion>
				</Section>

				<Alert className="mt-10">
					<ShieldCheckIcon />
					<AlertTitle>Solo para pruebas</AlertTitle>
					<AlertDescription>
						La credencial es compartida y no hay auditoría por usuario. Antes de
						producción: OAuth, dominio propio y una política de acceso de SAI.
						Las herramientas son de solo lectura y no modifican la base de
						conocimiento.
					</AlertDescription>
				</Alert>
			</main>
		</div>
	);
}
