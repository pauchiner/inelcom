export type Subnet = {
	prefix: number;
	address: number;
	network: number;
	broadcast: number;
	mask: number;
	hosts: number;
	total: number;
};

const MAX_OCTET = 255;
const ADDRESS_BITS = 32;
const DEFAULT_PREFIX = 24;

export function parseIpv4(value: string): number | null {
	const octets = value.trim().split('.');
	if (octets.length !== 4) {
		return null;
	}

	let address = 0;
	for (const octet of octets) {
		if (!/^\d{1,3}$/.test(octet)) {
			return null;
		}
		const parsed = Number(octet);
		if (parsed > MAX_OCTET) {
			return null;
		}
		address = (address << 8) | parsed;
	}

	return address >>> 0;
}

export function toOctets(address: number): number[] {
	return [24, 16, 8, 0].map(shift => (address >>> shift) & 0xff);
}

export function formatIpv4(address: number): string {
	return toOctets(address).join('.');
}

export function prefixToMask(prefix: number): number {
	if (prefix <= 0) {
		return 0;
	}
	if (prefix >= ADDRESS_BITS) {
		return 0xffffffff;
	}
	return (0xffffffff << (ADDRESS_BITS - prefix)) >>> 0;
}

export function hostCount(prefix: number): number {
	const total = 2 ** (ADDRESS_BITS - prefix);
	// A /31 and a /32 have no reserved network or broadcast address.
	return prefix >= 31 ? total : total - 2;
}

export function describeSubnet(cidr: string): Subnet | null {
	if (cidr.trim().split('/').length > 2) {
		return null;
	}
	const [addressPart, prefixPart] = cidr.split('/');
	const address = parseIpv4(addressPart);
	if (address === null) {
		return null;
	}

	if (prefixPart !== undefined && prefixPart.trim() === '') {
		return null;
	}

	const prefix = prefixPart === undefined ? DEFAULT_PREFIX : Number(prefixPart);
	if (!Number.isInteger(prefix) || prefix < 0 || prefix > ADDRESS_BITS) {
		return null;
	}

	const mask = prefixToMask(prefix);
	const network = (address & mask) >>> 0;
	const broadcast = (network | (~mask >>> 0)) >>> 0;

	return {
		prefix,
		address,
		network,
		broadcast,
		mask,
		hosts: hostCount(prefix),
		total: 2 ** (ADDRESS_BITS - prefix)
	};
}
