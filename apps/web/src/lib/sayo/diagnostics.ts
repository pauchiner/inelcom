const RAW_REPORT_PATTERN = /\bRX:\s*(?:[0-9a-f]{2}\s*)+/gi;

export function redactSayoDiagnostic(message: string): string {
	return message.replace(RAW_REPORT_PATTERN, 'RX: [redacted]');
}
