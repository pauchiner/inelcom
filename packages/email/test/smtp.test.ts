import {createSmtpConnector} from '../src/socket';
import {afterAll, beforeAll, expect, test} from 'bun:test';
import {SMTPServer} from 'smtp-server';
import {createTransport} from 'nodemailer';
import {createSmtpMailer} from '../src/index';
import {createMessageSender} from '../src/message';

const messages: string[] = [];
const server = new SMTPServer({
	// A loopback-only fake server exercises SMTP without external delivery.
	secure: false,
	disabledCommands: ['STARTTLS'],
	allowInsecureAuth: true,
	onAuth(authentication, _session, callback) {
		if (
			authentication.username !== 'test-user' ||
			authentication.password !== 'test-password'
		) {
			callback(new Error('Authentication failed'));
			return;
		}
		callback(null, {user: 'test-user'});
	},
	onData(stream, _session, callback) {
		let message = '';
		stream.on('data', chunk => {
			message += chunk.toString();
		});
		stream.on('end', () => {
			messages.push(message);
			callback();
		});
	}
});
let port = 0;
beforeAll(async () => {
	await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
	const address = server.server.address();
	if (!address || typeof address === 'string') {
		throw new Error('No SMTP test address');
	}
	port = address.port;
});
afterAll(async () => {
	await new Promise<void>(resolve => server.close(resolve));
});

test('SMTP delivery authenticates and preserves recipient and sign-in code', async () => {
	const sender = createMessageSender(
		createTransport({
			host: '127.0.0.1',
			getSocket: createSmtpConnector({
				host: '127.0.0.1',
				port,
				security: 'starttls'
			}),
			port,
			secure: false,
			ignoreTLS: true,
			auth: {user: 'test-user', pass: 'test-password'}
		}),
		'sender@example.com'
	);
	await sender({
		to: 'employee@inelcom.es',
		subject: 'SAI sign-in',
		text: 'Your code: 123456'
	});
	expect(messages).toHaveLength(1);
	expect(messages[0]).toContain('To: employee@inelcom.es');
	expect(messages[0]).toContain('From: sender@example.com');
	expect(messages[0]).toContain('123456');
});

test('SMTP errors do not disclose connection credentials', async () => {
	const sender = createMessageSender(
		createTransport({
			host: '127.0.0.1',
			getSocket: createSmtpConnector({
				host: '127.0.0.1',
				port,
				security: 'starttls'
			}),
			port,
			secure: false,
			ignoreTLS: true,
			auth: {user: 'wrong', pass: 'private-value-not-to-log'}
		}),
		'sender@example.com'
	);
	await expect(
		sender({to: 'employee@inelcom.es', subject: 'Test', text: 'Test'})
	).rejects.toThrow('Email delivery failed');
});

test('invalid configuration and message headers are rejected', async () => {
	expect(() =>
		createSmtpMailer({
			host: 'smtp.resend.com',
			port: 465,
			security: 'tls',
			username: 'resend',
			password: '',
			from: 'sender@example.com'
		})
	).toThrow('Invalid SMTP configuration');
	const sender = createMessageSender(
		createTransport({streamTransport: true}),
		'sender@example.com'
	);
	await expect(
		sender({
			to: 'employee@inelcom.es',
			subject: 'Hello\r\nBcc: other@example.com',
			text: 'Test'
		})
	).rejects.toThrow('Invalid email message');
});
