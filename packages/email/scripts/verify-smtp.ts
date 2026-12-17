import {verifySmtpConnection} from '../src/index';

const password = process.argv.includes('--stdin')
	? (await Bun.stdin.text()).trim()
	: (process.env.SMTP_PASSWORD ?? '');
const security = process.env.SMTP_SECURITY ?? 'tls';
if (security !== 'tls' && security !== 'starttls') {
	throw new Error('SMTP_SECURITY must be tls or starttls');
}
try {
	await verifySmtpConnection({
		host: process.env.SMTP_HOST ?? 'smtp.resend.com',
		port: process.env.SMTP_PORT ?? '465',
		security,
		username: process.env.SMTP_USERNAME ?? 'resend',
		password,
		from: process.env.SMTP_FROM ?? 'login@pauchiner.dev'
	});
	process.stdout.write(
		'SMTP TLS and authentication verified. No message was sent.\n'
	);
} catch {
	process.stderr.write(
		'SMTP verification failed. Check TLS settings and SMTP credentials.\n'
	);
	process.exitCode = 1;
}
