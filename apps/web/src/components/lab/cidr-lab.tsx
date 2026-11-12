import {NetworkIcon} from '@phosphor-icons/react';
import {cn} from '@inelcom/ui';
import {useState} from 'react';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {Slider} from '@/components/ui/slider';
import {describeSubnet, formatIpv4, toOctets} from '@/lib/subnet';
import type {Subnet} from '@/lib/subnet';
import {LabCard} from './lab-card';

const DEFAULT_CIDR = '192.168.1.10/24';
const OCTET_COUNT = 4;
const BIT_COUNT = 8;

function Stat({label, value}: {label: string; value: string}) {
	return (
		<div className="flex min-w-0 flex-col gap-0.5 border-l pl-2">
			<dt className="text-[0.5625rem] tracking-wide text-muted-foreground uppercase">
				{label}
			</dt>
			<dd className="truncate font-mono text-[0.6875rem]">{value}</dd>
		</div>
	);
}

function Results({subnet}: {subnet: Subnet}) {
	const network = formatIpv4(subnet.network);
	const broadcast = formatIpv4(subnet.broadcast);
	const mask = formatIpv4(subnet.mask);
	const first = formatIpv4(
		subnet.prefix >= 31 ? subnet.network : subnet.network + 1
	);
	const last = formatIpv4(
		subnet.prefix >= 31 ? subnet.broadcast : subnet.broadcast - 1
	);

	return (
		<>
			<dl className="grid grid-cols-2 gap-x-3 gap-y-2">
				<Stat label="Red" value={network} />
				<Stat label="Máscara" value={mask} />
				<Stat label="Broadcast" value={broadcast} />
				<Stat label="Hosts" value={subnet.hosts.toLocaleString('es-ES')} />
			</dl>
			<p className="text-[0.625rem] text-muted-foreground">
				Rango útil{' '}
				<span className="font-mono text-foreground">
					{first} – {last}
				</span>{' '}
				· {subnet.total.toLocaleString('es-ES')} direcciones
			</p>
		</>
	);
}

export function CidrLab() {
	const [cidr, setCidr] = useState(DEFAULT_CIDR);
	const [prefix, setPrefix] = useState(24);
	const subnet = describeSubnet(cidr);
	const invalid = subnet === null;
	const octets = subnet ? toOctets(subnet.address) : [];
	const addressBits = subnet
		? octets.flatMap(octet =>
				Array.from(
					{length: BIT_COUNT},
					(_, bit) => (octet >> (BIT_COUNT - 1 - bit)) & 1
				)
			)
		: [];

	function updateCidr(next: string) {
		setCidr(next);
		const parsed = describeSubnet(next);
		if (parsed) {
			setPrefix(parsed.prefix);
		}
	}

	function updatePrefix(next: number) {
		setPrefix(next);
		const [address] = cidr.split('/');
		setCidr(`${address}/${next}`);
	}

	return (
		<LabCard
			description="Escribe una IP y mueve el prefijo: mira cómo cambian los bits de red y de host."
			icon={<NetworkIcon className="text-sky-500" />}
			title="CIDR"
		>
			<div className="flex flex-col gap-1.5">
				<div className="flex items-center justify-between gap-2">
					<Label htmlFor="cidr-input">Dirección</Label>
					<span
						className={cn(
							'text-[0.625rem]',
							invalid ? 'text-destructive' : 'text-muted-foreground'
						)}
					>
						{invalid ? 'No válida' : `/${prefix}`}
					</span>
				</div>
				<Input
					autoComplete="off"
					id="cidr-input"
					aria-invalid={invalid}
					onChange={event => updateCidr(event.target.value)}
					placeholder="192.168.1.10/24"
					spellCheck={false}
					value={cidr}
				/>
			</div>

			<div className="flex flex-col gap-2">
				<div className="flex items-center justify-between text-[0.625rem] text-muted-foreground">
					<span>Prefijo</span>
					<span className="font-mono text-foreground">/{prefix}</span>
				</div>
				<Slider
					max={32}
					min={0}
					onValueChange={next => {
						const nextPrefix = typeof next === 'number' ? next : next[0];
						updatePrefix(nextPrefix);
					}}
					step={1}
					value={[prefix]}
				/>
			</div>

			<div className="grid grid-cols-4 gap-2">
				{Array.from({length: OCTET_COUNT}, (_, octet) => (
					<div className="min-w-0" key={octet}>
						<div className="grid grid-cols-8 gap-px">
							{addressBits
								.slice(octet * BIT_COUNT, octet * BIT_COUNT + BIT_COUNT)
								.map((bitValue, bit) => {
									const isNetwork = octet * BIT_COUNT + bit < prefix;
									return (
										<span
											className={cn(
												'flex h-5 items-center justify-center border text-[0.4375rem] leading-none transition-colors duration-500',
												isNetwork
													? 'border-foreground/20 bg-foreground text-background'
													: 'border-border text-muted-foreground/70'
											)}
											key={bit}
											style={{
												transitionDelay: `${(octet * BIT_COUNT + bit) * 6}ms`
											}}
										>
											{bitValue}
										</span>
									);
								})}
						</div>
						<p className="pt-1 text-center text-[0.625rem] text-muted-foreground">
							{subnet ? octets[octet] : '—'}
						</p>
					</div>
				))}
			</div>

			{subnet ? (
				<Results subnet={subnet} />
			) : (
				<p className="border border-dashed p-2 text-[0.625rem] text-muted-foreground">
					Escribe una dirección IPv4 con prefijo, por ejemplo{' '}
					<span className="font-mono">192.168.1.10/24</span>.
				</p>
			)}
		</LabCard>
	);
}
