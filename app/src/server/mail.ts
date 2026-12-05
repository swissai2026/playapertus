import type { Locale } from "../shared/locale";

/** Settings of the production mail account (Infomaniak SMTP). Without a user and password, mail is off in production and only logged in development. */
interface MailConfig {
	/** The mailbox that sends: its full address. */
	SMTP_USER: string;
	SMTP_PASSWORD: string;
	/** Defaults to mail.infomaniak.com. */
	SMTP_HOST: string;
	/** Sender shown to readers, e.g. "Apertus Party <hello@example.ch>". Defaults to the mailbox address. */
	MAIL_FROM: string;
}

declare global {
	interface Env extends Partial<MailConfig> {}
}

export interface Mail {
	to: string;
	subject: string;
	text: string;
}

export interface Mailer {
	send(mail: Mail): Promise<void>;
}

/** Mail sent by the development mailer, newest last; tests and scripts read the links from here. */
export const outbox: Mail[] = [];

/** Development and tests: print the mail and keep it in memory. */
export const devMailer: Mailer = {
	async send(mail) {
		outbox.push(mail);
		console.log(`[mail] to ${mail.to}: ${mail.subject}\n${mail.text}`);
	},
};

/** Infomaniak has no HTTP send API; mail goes through its SMTP submission port (587, STARTTLS) over a Workers socket. */
function smtpMailer(host: string, user: string, password: string, from: string): Mailer {
	return {
		async send(mail) {
			// Loaded on first use: it needs the Workers socket API, which tests and tooling do not have.
			const { WorkerMailer } = await import("worker-mailer");
			await WorkerMailer.send(
				{
					host,
					port: 587,
					startTls: true,
					credentials: { username: user, password },
					authType: "plain",
					name: user.split("@")[1],
				},
				{ from, to: mail.to, subject: mail.subject, text: mail.text },
			);
		},
	};
}

/** The mailer of this deployment, or null when mail is off: a production build without SMTP settings. */
export function mailerFor(env: Env): Mailer | null {
	const { SMTP_USER: user, SMTP_PASSWORD: password } = env;
	if (user && password) return smtpMailer(env.SMTP_HOST ?? "mail.infomaniak.com", user, password, env.MAIL_FROM ?? user);
	return import.meta.env.DEV ? devMailer : null;
}

export type MailKind = "confirm" | "signin";

const TEXTS: Record<Locale, Record<MailKind, { subject: string; intro: string }> & { outro: string }> = {
	en: {
		confirm: { subject: "Confirm your recovery email", intro: "Confirm this address as the recovery email of your Apertus Party name:" },
		signin: { subject: "Your sign-in link", intro: "Sign in to Apertus Party on this device:" },
		outro: "The link works once and expires in 15 minutes. If you did not ask for it, ignore this mail.",
	},
	fr: {
		confirm: {
			subject: "Confirmez votre e-mail de récupération",
			intro: "Confirmez cette adresse comme e-mail de récupération de votre nom Apertus Party :",
		},
		signin: { subject: "Votre lien de connexion", intro: "Connectez-vous à Apertus Party sur cet appareil :" },
		outro: "Le lien ne fonctionne qu'une fois et expire dans 15 minutes. Si vous n'en êtes pas à l'origine, ignorez ce message.",
	},
	de: {
		confirm: {
			subject: "Bestätige deine Wiederherstellungs-E-Mail",
			intro: "Bestätige diese Adresse als Wiederherstellungs-E-Mail für deinen Apertus-Party-Namen:",
		},
		signin: { subject: "Dein Anmeldelink", intro: "Melde dich auf diesem Gerät bei Apertus Party an:" },
		outro: "Der Link funktioniert einmal und läuft in 15 Minuten ab. Falls du ihn nicht angefordert hast, ignoriere diese Mail.",
	},
	it: {
		confirm: {
			subject: "Conferma la tua e-mail di recupero",
			intro: "Conferma questo indirizzo come e-mail di recupero del tuo nome Apertus Party:",
		},
		signin: { subject: "Il tuo link di accesso", intro: "Accedi ad Apertus Party su questo dispositivo:" },
		outro: "Il link funziona una sola volta e scade tra 15 minuti. Se non l'hai richiesto, ignora questo messaggio.",
	},
};

/** A short plain mail in the player's language. */
export function composeMail(kind: MailKind, locale: Locale, to: string, link: string): Mail {
	const t = TEXTS[locale] ?? TEXTS.en;
	return { to, subject: t[kind].subject, text: `${t[kind].intro}\n\n${link}\n\n${t.outro}\n` };
}
