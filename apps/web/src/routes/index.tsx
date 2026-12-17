import {
	ArrowUpRightIcon,
	EnvelopeIcon,
	FlaskIcon,
	KeyboardIcon,
	PlugsConnectedIcon,
	ScanIcon,
	SparkleIcon,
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
	{id: 'ai', label: 'AI', count: '02'},
	{id: 'laboratorio', label: 'Laboratorio', count: '03'},
	{id: 'playground', label: 'Playground', count: '04'}
];

function SectionHeader({
	icon,
	title,
	description,
	count,
	badge
}: {
	icon: ReactNode;
	title: string;
	description: string;
	count: number;
	badge?: string;
}) {
	return (
		<div className="flex items-end justify-between gap-2 border-b pb-2">
			<div>
				<h2 className="flex items-center gap-2 text-xl font-bold">
					<span className="inline-block transition-transform duration-300 group-hover/section:-rotate-6">
						{icon}
					</span>
					{title}
					{badge && <Badge variant="secondary">{badge}</Badge>}
				</h2>
				<p className="font-sans text-sm text-muted-foreground">{description}</p>
			</div>
			<Badge
				aria-hidden="true"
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
			<main className="relative isolate mx-auto flex w-full max-w-5xl min-w-0 flex-1 flex-col pt-16 pb-12 text-[0.9375rem] leading-relaxed">
				<div
					aria-hidden="true"
					className="bg-dot pointer-events-none absolute inset-x-0 top-0 -z-10 h-72"
				/>
			<header className="max-w-3xl">
					<div className="flex items-center gap-2 text-xs text-muted-foreground">
						<WrenchIcon className="size-4" />
						Herramientas internas
					</div>
					<h1 className="pt-3 text-[2.5rem] leading-tight font-bold tracking-tight max-md:text-[2rem]">
						Un sitio chulísimo
						<span
							aria-hidden="true"
							className="caret ml-1 inline-block h-[1.05em] w-[0.5ch] translate-y-[0.12em] bg-foreground"
						/>
					</h1>
					<p className="max-w-[60ch] pt-3 font-sans text-base leading-relaxed text-muted-foreground">
						Para recabar cosas de este querido lugar llamado SAI: scripts de
						preparación, herramientas de IA, configuración de teclados macro y un
						playground para jugar con la red.
					</p>
				</header>

				<nav aria-label="Secciones" className="scroll-fade-x flex gap-2 overflow-x-auto pt-8 pb-1">
					{SECTIONS.map(section => (
						<a
							className="group inline-flex min-h-8 shrink-0 items-center gap-1.5 border px-2.5 py-1 text-xs text-muted-foreground transition-[border-color,color,transform] duration-200 hover:-translate-y-0.5 hover:border-foreground/30 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-offset-2 focus-visible:outline-none"
							href={`#${section.id}`}
							key={section.id}
						>
							<span className="size-1 bg-foreground/30 transition-colors group-hover:bg-foreground" />
							{section.label}
							<span className="font-mono text-xs tabular-nums text-muted-foreground">
								{section.count}
							</span>
						</a>
					))}
				</nav>

				<section className="group/section scroll-mt-28 pt-16 max-md:pt-10" id="scripts">
					<SectionHeader
						count={1}
						description="Utilidades de terminal para preparar equipos."
						icon={<TerminalWindowIcon />}
						title="Scripts"
					/>
					<div className="grid gap-5 pt-5 lg:grid-cols-2">
						<ScriptCard
							description="Instala Packet Tracer 9.0.0 (la versión permitida en appsEdu) y aplica la EULA a todos los usuarios del equipo."
							icon={<EnvelopeIcon />}
							scriptName="packet-tracer.sh"
							title="Cisco Packet Tracer"
						/>
						<ScriptCard
							description="Configura escáneres de forma rápida y añade un acceso directo en el escritorio de cada usuario."
							icon={<ScanIcon />}
							scriptName="escaner.sh"
							title="Escáner"
						/>
					</div>
				</section>

				<section className="group/section scroll-mt-28 pt-16 max-md:pt-10" id="ai">
					<SectionHeader
						count={2}
						badge="alpha"
						description="Herramientas de inteligencia artificial y guías para conectarlas."
						icon={<SparkleIcon />}
						title="AI"
					/>
					<Link className="group mt-4 block rounded-none focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-offset-2 focus-visible:outline-none" to="/ai">
						<Card className="transition-[background-color,border-color,transform] duration-[250ms] group-hover:-translate-y-0.5 group-hover:bg-muted/40 group-hover:border-foreground/30 focus-within:ring-2 focus-within:ring-ring/60">
							<CardHeader>
								<CardTitle className="flex flex-row items-center gap-2 text-base font-bold">
									<PlugsConnectedIcon className="size-5" />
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

				<section className="group/section scroll-mt-28 pt-16 max-md:pt-10" id="laboratorio">
					<SectionHeader
						count={3}
						description="Configura teclados macro Sayo desde el navegador."
						icon={<KeyboardIcon />}
						title="Laboratorio"
					/>
					<Link className="group mt-4 block rounded-none focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-offset-2 focus-visible:outline-none" to="/device">
						<Card className="transition-[background-color,border-color,transform] duration-[250ms] group-hover:-translate-y-0.5 group-hover:bg-muted/40 group-hover:border-foreground/30 focus-within:ring-2 focus-within:ring-ring/60">
							<CardHeader>
								<CardTitle className="flex flex-row items-center gap-2 text-base font-bold">
									<KeyboardIcon className="size-5" />
									Configuración de teclados macro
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

				<section className="group/section scroll-mt-28 pt-16 max-md:pt-10" id="playground">
					<SectionHeader
						count={4}
						description="Juguetes para mirar la red y los bytes desde dentro."
						icon={<FlaskIcon />}
						title="Playground"
					/>
					<p className="pt-3 font-sans text-sm text-muted-foreground">
						Todo se calcula en tu navegador. Nada de lo que escribas sale de
						aquí.
					</p>
					<div className="grid items-stretch gap-5 pt-5 lg:grid-cols-2">
						<CidrLab />
						<ByteLab />
						<HashLab />
						<PortsLab />
					</div>
				</section>
			</main>
		</div>
	);
}
