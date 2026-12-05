import type { Locale } from "../shared/locale";

/** Settings of the production mail provider; without them mail is only logged. */
interface MailConfig {
	/** Full URL of the provider's send endpoint, from the Infomaniak console. */
	INFOMANIAK_MAIL_SEND_URL: string;
	INFOMANIAK_MAIL_TOKEN: string;
	/** Sender address, e.g. "Apertus Party <hello@example.ch>". */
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

function infomaniakMailer(url: string, token: string, from: string): Mailer {
	return {
		async send(mail) {
			const res = await fetch(url, {
				method: "POST",
				headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
				body: JSON.stringify({ from, to: mail.to, subject: mail.subject, text: mail.text }),
			});
			if (!res.ok) throw new Error(`mail provider answered ${res.status}`);
		},
	};
}

export function mailerFor(env: Env): Mailer {
	const { INFOMANIAK_MAIL_SEND_URL: url, INFOMANIAK_MAIL_TOKEN: token, MAIL_FROM: from } = env;
	return url && token && from ? infomaniakMailer(url, token, from) : devMailer;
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
