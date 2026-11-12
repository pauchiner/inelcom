import {MagnifyingGlassIcon, PlugsIcon} from '@phosphor-icons/react';
import {useState} from 'react';
import {Badge} from '@/components/ui/badge';
import {Input} from '@/components/ui/input';
import {LabCard} from './lab-card';

type Protocol = 'TCP' | 'UDP' | 'TCP/UDP';

type PortEntry = {
	port: number;
	protocol: Protocol;
	service: string;
};

const PORTS: PortEntry[] = [
	{port: 20, protocol: 'TCP', service: 'FTP (datos)'},
	{port: 21, protocol: 'TCP', service: 'FTP (control)'},
	{port: 22, protocol: 'TCP', service: 'SSH'},
	{port: 23, protocol: 'TCP', service: 'Telnet'},
	{port: 25, protocol: 'TCP', service: 'SMTP'},
	{port: 53, protocol: 'TCP/UDP', service: 'DNS'},
	{port: 67, protocol: 'UDP', service: 'DHCP (servidor)'},
	{port: 68, protocol: 'UDP', service: 'DHCP (cliente)'},
	{port: 69, protocol: 'UDP', service: 'TFTP'},
	{port: 80, protocol: 'TCP', service: 'HTTP'},
	{port: 110, protocol: 'TCP', service: 'POP3'},
	{port: 123, protocol: 'UDP', service: 'NTP'},
	{port: 143, protocol: 'TCP', service: 'IMAP'},
	{port: 161, protocol: 'UDP', service: 'SNMP'},
	{port: 389, protocol: 'TCP/UDP', service: 'LDAP'},
	{port: 443, protocol: 'TCP', service: 'HTTPS'},
	{port: 445, protocol: 'TCP', service: 'SMB'},
	{port: 465, protocol: 'TCP', service: 'SMTPS'},
	{port: 514, protocol: 'UDP', service: 'Syslog'},
	{port: 587, protocol: 'TCP', service: 'SMTP (envío)'},
	{port: 636, protocol: 'TCP', service: 'LDAPS'},
	{port: 993, protocol: 'TCP', service: 'IMAPS'},
	{port: 995, protocol: 'TCP', service: 'POP3S'},
	{port: 1433, protocol: 'TCP', service: 'SQL Server'},
	{port: 1521, protocol: 'TCP', service: 'Oracle'},
	{port: 2049, protocol: 'TCP', service: 'NFS'},
	{port: 3306, protocol: 'TCP', service: 'MySQL'},
	{port: 3389, protocol: 'TCP', service: 'RDP'},
	{port: 5432, protocol: 'TCP', service: 'PostgreSQL'},
	{port: 5900, protocol: 'TCP', service: 'VNC'},
	{port: 6379, protocol: 'TCP', service: 'Redis'},
	{port: 8080, protocol: 'TCP', service: 'HTTP alternativo'}
];

function matches(entry: PortEntry, query: string): boolean {
	if (query === '') {
		return true;
	}
	return (
		entry.service.toLowerCase().includes(query) ||
		String(entry.port).includes(query)
	);
}

export function PortsLab() {
	const [query, setQuery] = useState('');
	const normalized = query.trim().toLowerCase();
	const filtered = PORTS.filter(entry => matches(entry, normalized));

	return (
		<LabCard
			description="Chuleta de puertos conocidos, con búsqueda por número o servicio."
			icon={<PlugsIcon className="text-amber-500" />}
			title="Puertos"
		>
			<div className="relative">
				<MagnifyingGlassIcon className="pointer-events-none absolute start-2 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
				<Input
					aria-label="Buscar puerto o servicio"
					autoComplete="off"
					className="ps-7"
					onChange={event => setQuery(event.target.value)}
					placeholder="22, ssh, https…"
					spellCheck={false}
					value={query}
				/>
			</div>

			<ul className="flex max-h-52 flex-col divide-y overflow-y-auto pe-1 [scrollbar-width:thin]">
				{filtered.length === 0 && (
					<li className="py-2 text-[0.6875rem] text-muted-foreground">
						No se encontraron puertos.
					</li>
				)}
				{filtered.map(entry => (
					<li
						className="group flex items-center gap-2 py-1.5 text-[0.6875rem] transition-colors hover:bg-muted/60"
						key={`${entry.port}-${entry.protocol}`}
					>
						<span className="w-10 shrink-0 font-medium tabular-nums">
							{entry.port}
						</span>
						<Badge
							className="w-14 justify-center text-[0.5rem]"
							variant="outline"
						>
							{entry.protocol}
						</Badge>
						<span className="truncate text-muted-foreground group-hover:text-foreground">
							{entry.service}
						</span>
					</li>
				))}
			</ul>

			<p aria-live="polite" className="text-[0.625rem] text-muted-foreground">
				{filtered.length} de {PORTS.length} puertos
				{filtered.length === 0 ? ' · prueba con otro término' : ''}
			</p>
		</LabCard>
	);
}
