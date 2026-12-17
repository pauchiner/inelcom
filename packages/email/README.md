# Email delivery (`@inelcom/email`)

Server-only SMTP delivery shared by portal login and future invitation workflows.
Delivery uses SMTP on both Node and Cloudflare Workers. A runtime socket connector
bypasses Nodemailer's unsupported DNS resolution in Workers while preserving TLS
and certificate verification. No Resend HTTP adapter is used.

Resend settings: `SMTP_HOST=smtp.resend.com`, `SMTP_PORT=465`,
`SMTP_SECURITY=tls`, `SMTP_USERNAME=resend`. The SMTP password is a Resend API
key. The sender must belong to a domain verified in Resend. See
https://resend.com/docs/send-with-smtp.

`tls` uses implicit TLS; `starttls` requires a successful TLS upgrade. Certificate
validation stays enabled and the minimum TLS version is 1.2. Plaintext SMTP is
not supported in production. Port 25 is unsuitable for Workers; use 465.

```ts
import {createSmtpMailer} from '@inelcom/email';

const sendEmail = createSmtpMailer({
  host: settings.host,
  port: settings.port,
  security: 'tls',
  username: settings.username,
  password: settings.password,
  from: settings.from
});
await sendEmail({to: recipient, subject: 'SAI', text: message});
```

`verifySmtpConnection` checks TLS and SMTP authentication without sending a
message. The `smtp:verify` script reads SMTP settings from the environment;
`--stdin` accepts the password from a private one-line file. Never put credentials
in command arguments or commit them. Delivery errors omit provider diagnostics
that could include credentials. Message content cannot load URLs or files.

Local tests authenticate against a loopback fake SMTP server and check delivery,
failed credentials, and header validation. The fake server permits plaintext only
inside that test; the production sender always requires TLS.

Cloudflare uses the same SMTP mailer. Its custom socket connector lets the runtime
resolve the hostname and supports implicit TLS or required STARTTLS. TLS and SMTP
authentication were verified in the Workers runtime without sending email.
