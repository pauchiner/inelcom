import {
	ArrowUpRightIcon,
	EnvelopeIcon,
	FlaskIcon,
	KeyboardIcon,
	PlugsConnectedIcon,
	ScanIcon,
	TerminalWindowIcon,
	WrenchIcon
} from '@phosphor-icons/react';
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle
} from '@inelcom/ui';
import {Link, createFileRoute} from '@tanstack/react-router';
import type {ReactNode} from 'react';
import {ScriptCard} from '@/components/code-block';
import {ByteLab, CidrLab, HashLab, PortsLab} from '@/components/lab';
import {Badge} from '@/components/ui/badge';

export const Route = createFileRoute('/')({component: App});

const SECTIONS = [
	{id: 'scripts', label: 'Scripts', count: '01'},
	{id: 'conocimiento', label: 'Conocimiento', count: '02'},
	{id: 'laboratorio', label: 'Laboratorio', count: '03'},
	{id: 'device', label: 'Device lab', count: '04'}
];

function SectionHeader({
	icon,
	title,
	description,
	count
}: {
	icon: ReactNode;
	title: string;
	description: string;
	count: number;
}) {
	return (
		<div className="flex flex-wrap items-end justify-between gap-2 border-b pb-2">
			<div>
				<h2 className="flex items-center gap-2 text-lg font-bold">
					<span className="inline-block transition-transform duration-300 group-hover/section:-rotate-6">
						{icon}
					</span>
					{title}
				</h2>
				<p className="text-xs text-muted-foreground">{description}</p>
			</div>
			<Badge
				className="transition-transform duration-300 group-hover/section:scale-105"
				variant="outline"
			>
				{count.toString().padStart(2, '0')}
			</Badge>
		</div>
	);
}

function App() {
	return (
		<div>
			<main className="relative isolate mx-auto flex w-full max-w-4xl min-w-0 flex-1 flex-col pt-12 pb-12 text-sm leading-loose">
				<div
					aria-hidden="true"
					className="bg-dot pointer-events-none absolute inset-x-0 top-0 -z-10 h-72"
				/>
				<header className="max-w-2xl">
					<div className="flex items-center gap-2 text-xs text-muted-foreground">
						<WrenchIcon className="size-4" />
						Herramientas internas
					</div>
					<h1 className="pt-3 text-2xl font-bold">
						Un sitio chulísimo
						<span
							aria-hidden="true"
							className="caret ml-1 inline-block h-[1.05em] w-[0.5ch] translate-y-[0.12em] bg-foreground"
						/>
					</h1>
					<p className="max-w-xl pt-2 text-muted-foreground">
						Para recabar cosas de este querido lugar llamado SAI: scripts de
						preparación, un laboratorio para jugar con la red y servidores MCP.
					</p>
				</header>

				<nav aria-label="Secciones" className="flex flex-wrap gap-2 pt-6">
					{SECTIONS.map(section => (
						<a
							className="group inline-flex items-center gap-1.5 border px-2 py-1 text-[0.6875rem] text-muted-foreground transition-all duration-200 hover:-translate-y-0.5 hover:border-foreground/30 hover:text-foreground"
							href={`#${section.id}`}
							key={section.id}
						>
							<span className="size-1 bg-foreground/30 transition-colors group-hover:bg-foreground" />
							{section.label}
							<span className="font-mono text-[0.5625rem] text-muted-foreground/60">
								{section.count}
							</span>
						</a>
					))}
				</nav>

				<section className="group/section scroll-mt-24 pt-10" id="scripts">
					<SectionHeader
						count={1}
						description="Utilidades de terminal para preparar equipos."
						icon={<TerminalWindowIcon />}
						title="Scripts"
					/>
					<div className="grid gap-4 pt-4 md:grid-cols-2">
						<ScriptCard
							description="Instala Packet Tracer 9.0.0 (la versión permitida en appsEdu) y aplica la EULA a todos los usuarios del equipo."
							icon={<EnvelopeIcon className="fill-blue-400" />}
							scriptName="packet-tracer.sh"
							title="Cisco Packet Tracer"
						/>
						<ScriptCard
							description="Configura escáneres de forma rápida y añade un acceso directo en el escritorio de cada usuario."
							icon={<ScanIcon className="fill-green-400" />}
							scriptName="escaner.sh"
							title="Escáner"
						/>
					</div>
				</section>

				<section className="group/section scroll-mt-24 pt-10" id="conocimiento">
					<SectionHeader
						count={2}
						description="Servidores MCP y guías para conectarlos."
						icon={<PlugsConnectedIcon />}
						title="Conocimiento"
					/>
					<Link className="group mt-4 block" to="/mcp">
						<Card className="transition-all duration-300 group-hover:-translate-y-0.5 group-hover:bg-muted/40 group-hover:shadow-md">
							<CardHeader>
								<CardTitle className="flex flex-row items-center gap-2 text-base font-bold">
									<PlugsConnectedIcon className="size-5 text-blue-500" />
									SAI Knowledge MCP
									<ArrowUpRightIcon className="ml-auto size-4 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
								</CardTitle>
								<CardDescription>
									La base de conocimiento de SAI como servidor MCP remoto. Guía
									de conexión para Claude y ChatGPT.
								</CardDescription>
							</CardHeader>
							<CardContent>
								<div className="flex flex-wrap gap-2">
									<Badge variant="secondary">MCP</Badge>
									<Badge variant="outline">4 herramientas</Badge>
									<Badge variant="outline">Solo lectura</Badge>
								</div>
							</CardContent>
						</Card>
					</Link>
				</section>

				<section className="group/section scroll-mt-24 pt-10" id="laboratorio">
					<SectionHeader
						count={3}
						description="Juguetes para mirar la red y los bytes desde dentro."
						icon={<FlaskIcon />}
						title="Laboratorio"
					/>
					<p className="pt-3 text-[0.6875rem] text-muted-foreground">
						Todo se calcula en tu navegador. Nada de lo que escribas sale de
						aquí.
					</p>
					<div className="grid items-stretch gap-4 pt-4 md:grid-cols-2">
						<CidrLab />
						<ByteLab />
						<HashLab />
						<PortsLab />
					</div>
				</section>

				<section className="group/section scroll-mt-24 pt-10" id="device">
					<SectionHeader
						count={4}
						description="Configura teclados macro Sayo desde el navegador."
						icon={<KeyboardIcon />}
						title="Device lab"
					/>
					<Link className="group mt-4 block" to="/device">
						<Card className="transition-all duration-300 group-hover:-translate-y-0.5 group-hover:bg-muted/40 group-hover:shadow-md">
							<CardHeader>
								<CardTitle className="flex flex-row items-center gap-2 text-base font-bold">
									<KeyboardIcon className="size-5" />
									Sayo device lab
									<ArrowUpRightIcon className="ml-auto size-4 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
								</CardTitle>
								<CardDescription>
									Prototipo de configuración de teclas, perfiles y macros con
									WebHID.
								</CardDescription>
							</CardHeader>
							<CardContent className="flex flex-wrap gap-2">
								<Badge variant="secondary">WebHID</Badge>
								<Badge variant="outline">8 teclas</Badge>
								<Badge variant="outline">Modo demo</Badge>
							</CardContent>
						</Card>
					</Link>
				</section>
			</main>
		</div>
	);
}
