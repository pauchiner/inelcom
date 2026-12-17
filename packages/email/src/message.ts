import type {Transporter} from 'nodemailer';
import {z} from 'zod';

const messageSchema = z.object({
	to: z.email(),
	subject: z
		.string()
		.min(1)
		.max(200)
		.regex(/^[^\r\n]+$/),
	text: z.string().min(1)
});

export type EmailMessage = z.infer<typeof messageSchema>;
export type Mailer = (message: EmailMessage) => Promise<void>;

export function validateEmailMessage(message: unknown): EmailMessage {
	const validated = messageSchema.safeParse(message);
	if (!validated.success) {
		throw new Error('Invalid email message');
	}
	return validated.data;
}

export function createMessageSender(
	transport: Pick<Transporter, 'sendMail'>,
	from: string
): Mailer {
	return async message => {
		const validated = validateEmailMessage(message);
		try {
			await transport.sendMail({
				from,
				...validated,
				disableFileAccess: true,
				disableUrlAccess: true
			});
		} catch {
			throw new Error('Email delivery failed');
		}
	};
}
