import {
	ArrowDownIcon,
	ArrowUpIcon,
	CheckCircleIcon,
	DownloadSimpleIcon,
	FloppyDiskIcon,
	KeyboardIcon,
	LightningIcon,
	LinkBreakIcon,
	PlugsConnectedIcon,
	PlusIcon,
	SlidersHorizontalIcon
} from '@phosphor-icons/react';
import {
	Button,
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle
} from '@inelcom/ui';
import {createFileRoute} from '@tanstack/react-router';
import {useState, type ReactNode} from 'react';
import {Badge} from '@/components/ui/badge';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';

export const Route = createFileRoute('/device')({
	component: DevicePage,
	head: () => ({meta: [{title: 'Device lab · Pauchiner Inelcom'}]})
});

type EditorTab = 'mapping' | 'macros' | 'lighting';

type KeyBinding = {
	key: string;
	label: string;
};

const DEFAULT_KEYS: KeyBinding[] = [
	{key: 'K1', label: 'Copy'},
	{key: 'K2', label: 'Paste'},
	{key: 'K3', label: 'Mute'},
	{key: 'K4', label: 'Play / pause'},
	{key: 'K5', label: 'Screenshot'},
	{key: 'K6', label: 'Next track'},
	{key: 'K7', label: '⌘ + ⇧ + 4'},
	{key: 'K8', label: 'Open terminal'}
];

const MACROS = [
	{
		title: 'Paste as plain text',
		keys: '⌘ V  ·  40 ms  ·  ⇧ ⌥ V',
		uses: '12 uses'
	},
	{
		title: 'Open daily toolkit',
		keys: '⌘ Space  ·  100 ms  ·  “SAI tools”',
		uses: '8 uses'
	},
	{title: 'Meeting mode', keys: 'Mute  ·  Camera off  ·  60 ms', uses: '3 uses'}
];

const TABS: {tab: EditorTab; label: string}[] = [
	{tab: 'mapping', label: 'Mapping'},
	{tab: 'macros', label: 'Macros'},
	{tab: 'lighting', label: 'Lighting'}
];

function DevicePage() {
	const [connected, setConnected] = useState(false);
	const [activeTab, setActiveTab] = useState<EditorTab>('mapping');
	const [selectedKey, setSelectedKey] = useState('K1');
	const [bindings, setBindings] = useState(DEFAULT_KEYS);
	const [saved, setSaved] = useState(true);

	const selectedBinding = bindings.find(binding => binding.key === selectedKey);

	const updateBinding = (label: string) => {
		setBindings(current =>
			current.map(binding =>
				binding.key === selectedKey ? {...binding, label} : binding
			)
		);
		setSaved(false);
	};

	const saveConfiguration = () => {
		setSaved(true);
	};

	const downloadConfiguration = () => {
		const file = new Blob(
			[JSON.stringify({profile: 'Workday', bindings}, null, 2)],
			{
				type: 'application/json'
			}
		);
		const url = URL.createObjectURL(file);
		const link = document.createElement('a');
		link.href = url;
		link.download = 'sai-keyboard-workday.json';
		link.click();
		URL.revokeObjectURL(url);
	};

	return (
		<main className="relative isolate mx-auto flex w-full max-w-6xl min-w-0 flex-1 flex-col pt-12 pb-12 text-sm">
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
						Configura tu macro teclado desde el navegador. Esta vista es un
						prototipo preparado para conectar WebHID.
					</p>
				</div>
				<div className="flex items-center gap-2">
					<Badge
						className="gap-1.5"
						variant={connected ? 'default' : 'outline'}
					>
						<span
							className={`size-1.5 ${connected ? 'bg-current' : 'bg-amber-500'}`}
						/>
						{connected ? 'Conectado' : 'Modo demo'}
					</Badge>
					<Button
						onClick={() => setConnected(current => !current)}
						size="sm"
						variant={connected ? 'outline' : 'default'}
					>
						{connected ? <LinkBreakIcon /> : <PlugsConnectedIcon />}
						{connected ? 'Desconectar' : 'Conectar dispositivo'}
					</Button>
				</div>
			</header>

			<div className="grid gap-5 pt-6 lg:grid-cols-[15rem_1fr]">
				<aside>
					<div className="flex items-center justify-between pb-2 text-[0.6875rem] font-medium text-muted-foreground">
						<span>DISPOSITIVOS</span>
						<PlusIcon className="size-3" />
					</div>
					<Card className="border-l-2 border-l-foreground">
						<CardContent className="p-3">
							<div className="flex items-start gap-3">
								<div className="flex size-8 items-center justify-center border bg-muted">
									<KeyboardIcon className="size-4" />
								</div>
								<div className="min-w-0">
									<p className="truncate text-xs font-medium">SayoDevice O3</p>
									<p className="pt-0.5 text-[0.625rem] text-muted-foreground">
										USB HID · 8 keys
									</p>
								</div>
							</div>
							<div className="mt-3 flex items-center gap-1.5 text-[0.625rem] text-green-600 dark:text-green-400">
								<span className="size-1.5 bg-current" /> Ready to configure
							</div>
						</CardContent>
					</Card>
					<div className="mt-6 border-t pt-4">
						<p className="text-[0.625rem] uppercase tracking-widest text-muted-foreground">
							Profiles
						</p>
						<div className="mt-3 space-y-1">
							{['Workday', 'Editing', 'Gaming'].map((profile, index) => (
								<button
									className={`flex w-full items-center justify-between px-2 py-1.5 text-left text-xs ${index === 0 ? 'bg-muted font-medium' : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground'}`}
									key={profile}
									type="button"
								>
									<span>{profile}</span>
									<span className="font-mono text-[0.625rem] text-muted-foreground/60">
										0{index + 1}
									</span>
								</button>
							))}
						</div>
						<Button
							className="mt-4 w-full justify-start"
							size="sm"
							variant="outline"
						>
							<PlusIcon /> New profile
						</Button>
					</div>
				</aside>

				<section className="min-w-0">
					<div className="flex flex-wrap items-center justify-between gap-3 pb-3">
						<div>
							<h2 className="text-base font-bold">Workday</h2>
							<p className="text-[0.6875rem] text-muted-foreground">
								Last saved just now · Profile 01
							</p>
						</div>
						<div className="flex items-center gap-2">
							<Button onClick={downloadConfiguration} size="sm" variant="ghost">
								<DownloadSimpleIcon /> Export
							</Button>
							<Button disabled={saved} onClick={saveConfiguration} size="sm">
								<FloppyDiskIcon /> {saved ? 'Saved' : 'Save changes'}
							</Button>
						</div>
					</div>
					<Card>
						<CardHeader className="border-b">
							<div className="flex items-start justify-between gap-3">
								<div>
									<CardTitle>Key layout</CardTitle>
									<CardDescription>
										Selecciona una tecla para editar su acción.
									</CardDescription>
								</div>
								<Badge variant="outline">8 / 8 asignadas</Badge>
							</div>
						</CardHeader>
						<CardContent className="grid gap-6 p-4 md:grid-cols-[1fr_16rem]">
							<div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
								{bindings.map(binding => (
									<button
										className={`group min-h-24 border p-3 text-left transition-all hover:-translate-y-0.5 hover:border-foreground/50 ${selectedKey === binding.key ? 'border-foreground bg-muted shadow-sm' : 'bg-background'}`}
										key={binding.key}
										onClick={() => setSelectedKey(binding.key)}
										type="button"
									>
										<div className="flex items-start justify-between">
											<span className="font-mono text-[0.625rem] text-muted-foreground">
												{binding.key}
											</span>
											<span className="size-2 border border-current opacity-30 group-hover:opacity-100" />
										</div>
										<p className="pt-6 text-xs font-medium">{binding.label}</p>
									</button>
								))}
							</div>
							<div className="border-l pl-4 max-md:border-t max-md:border-l-0 max-md:pt-4 max-md:pl-0">
								<p className="text-[0.625rem] uppercase tracking-widest text-muted-foreground">
									Selected key
								</p>
								<div className="flex items-center justify-between pt-2">
									<span className="text-sm font-bold">{selectedKey}</span>
									<Badge variant="secondary">Tap</Badge>
								</div>
								<Label
									className="block pt-4 text-[0.6875rem] text-muted-foreground"
									htmlFor="binding"
								>
									Action label
								</Label>
								<Input
									className="mt-1"
									id="binding"
									onChange={event => updateBinding(event.target.value)}
									value={selectedBinding?.label ?? ''}
								/>
								<Button className="mt-3 w-full" size="sm" variant="outline">
									<SlidersHorizontalIcon /> Advanced action
								</Button>
							</div>
						</CardContent>
					</Card>

					<div className="mt-5">
						<div className="flex items-center gap-1 border-b">
							{TABS.map(({tab, label}) => (
								<button
									className={`border-b-2 px-3 py-2 text-xs ${activeTab === tab ? 'border-foreground font-medium' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
									key={tab}
									onClick={() => setActiveTab(tab)}
									type="button"
								>
									{label}
								</button>
							))}
						</div>
						{activeTab === 'mapping' && (
							<div className="grid gap-3 pt-4 sm:grid-cols-2">
								<InfoCard
									icon={<LightningIcon />}
									title="Tap action"
									value="Sends one key or shortcut"
								/>
								<InfoCard
									icon={<ArrowDownIcon />}
									title="Hold action"
									value="Available in advanced mode"
								/>
							</div>
						)}
						{activeTab === 'macros' && (
							<div className="space-y-2 pt-4">
								{MACROS.map(macro => (
									<div
										className="flex flex-wrap items-center justify-between gap-3 border p-3"
										key={macro.title}
									>
										<div>
											<p className="text-xs font-medium">{macro.title}</p>
											<p className="pt-1 font-mono text-[0.625rem] text-muted-foreground">
												{macro.keys}
											</p>
										</div>
										<Badge variant="outline">{macro.uses}</Badge>
									</div>
								))}
								<Button className="mt-2" size="sm" variant="outline">
									<PlusIcon /> Add macro
								</Button>
							</div>
						)}
						{activeTab === 'lighting' && (
							<div className="grid gap-3 pt-4 sm:grid-cols-2">
								<InfoCard
									icon={<ArrowUpIcon />}
									title="Status LED"
									value="Soft white · 40% brightness"
								/>
								<InfoCard
									icon={<CheckCircleIcon />}
									title="When connected"
									value="Show profile color"
								/>
							</div>
						)}
					</div>
				</section>
			</div>
			<p className="pt-8 text-[0.625rem] text-muted-foreground">
				WebHID prototype · Chromium + HTTPS/localhost required for real hardware
				·{' '}
				<a
					className="underline underline-offset-2"
					href="https://github.com/Sayobot/sayo-device-web-hid"
					rel="noreferrer"
					target="_blank"
				>
					Protocol reference
				</a>
			</p>
		</main>
	);
}

function InfoCard({
	icon,
	title,
	value
}: {
	icon: ReactNode;
	title: string;
	value: string;
}) {
	return (
		<div className="border p-3">
			<div className="flex items-center gap-2 text-xs font-medium">
				{icon}
				{title}
			</div>
			<p className="pt-2 text-[0.6875rem] text-muted-foreground">{value}</p>
		</div>
	);
}
