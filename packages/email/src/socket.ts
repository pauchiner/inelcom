import {connect as connectTls} from 'node:tls';
import {connect as connectTcp} from 'node:net';
import type SMTPTransport from 'nodemailer/lib/smtp-transport';

/** Let the runtime socket API resolve the host, avoiding Nodemailer's DNS resolver. */
export function createSmtpConnector(settings: {
	host: string;
	port: number;
	security: 'tls' | 'starttls';
}): NonNullable<SMTPTransport.Options['getSocket']> {
	return (_options, callback) => {
		const secure = settings.security === 'tls';
		const socket = secure
			? connectTls({
					host: settings.host,
					port: settings.port,
					servername: settings.host,
					rejectUnauthorized: true,
					minVersion: 'TLSv1.2'
				})
			: connectTcp({host: settings.host, port: settings.port});
		let settled = false;
		const timer = setTimeout(
			() => socket.destroy(new Error('SMTP connection timed out')),
			10000
		);
		function failed(error: Error) {
			if (settled) {
				return;
			}
			settled = true;
			clearTimeout(timer);
			callback(error);
		}
		socket.once('error', failed);
		socket.once(secure ? 'secureConnect' : 'connect', () => {
			if (settled) {
				return;
			}
			settled = true;
			clearTimeout(timer);
			socket.removeListener('error', failed);
			callback(null, {connection: socket, secured: secure});
		});
	};
}
