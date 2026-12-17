import {createSmtpConnector} from './socket';
import {createTransport} from 'nodemailer';
import {z} from 'zod';
import {createMessageSender} from './message';
export type {EmailMessage, Mailer} from './message';

const smtpSchema = z.object({
	host: z
		.string()
		.min(1)
		.regex(/^[a-zA-Z0-9.-]+$/),
	port: z.coerce.number().int().min(1).max(65535),
	security: z.union([z.literal('tls'), z.literal('starttls')]),
	username: z.string().min(1),
	password: z.string().min(1),
	from: z.email()
});

function createSmtpTransport(settings: z.input<typeof smtpSchema>) {
	const parsed = smtpSchema.safeParse(settings);
	if (!parsed.success) {
		throw new Error('Invalid SMTP configuration');
	}
	const configuration = parsed.data;
	const transport = createTransport({
		getSocket: createSmtpConnector(configuration),
		host: configuration.host,
		port: configuration.port,
		secure: configuration.security === 'tls',
		requireTLS: true,
		auth: {user: configuration.username, pass: configuration.password},
		tls: {minVersion: 'TLSv1.2', rejectUnauthorized: true},
		connectionTimeout: 10000,
		greetingTimeout: 10000,
		socketTimeout: 20000,
		logger: false,
		debug: false
	});
	return {transport, from: configuration.from};
}

export function createSmtpMailer(settings: z.input<typeof smtpSchema>) {
	const {transport, from} = createSmtpTransport(settings);
	return createMessageSender(transport, from);
}

/** TLS and authentication check only; does not send a message. */
export async function verifySmtpConnection(
	settings: z.input<typeof smtpSchema>
) {
	const {transport} = createSmtpTransport(settings);
	try {
		await transport.verify();
	} catch {
		throw new Error('SMTP connection verification failed');
	} finally {
		transport.close();
	}
}
