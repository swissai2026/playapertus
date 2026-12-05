import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	ADDRESS_LIMIT,
	allowMail,
	confirmEmail,
	consumeToken,
	emailSchema,
	hashToken,
	IP_LIMIT,
	peekToken,
	removeEmail,
	startConfirmation,
	startSignIn,
	TOKEN_MS,
	verifySignIn,
} from "../src/server/emailAuth";
import { devMailer, mailerFor, outbox } from "../src/server/mail";
import { addPlayer, memoryD1 } from "./d1";

const ORIGIN = "https://party.test";
const tokenIn = (text: string) => text.match(/token=([a-f0-9]{64})/)?.[1] as string;
const lastLink = () => tokenIn(outbox.at(-1)?.text ?? "");

let d1: D1Database;
beforeEach(async () => {
	d1 = memoryD1();
	outbox.length = 0;
	await addPlayer(d1, "leo", "leo");
});

async function signInToken(email: string, ip = "1.1.1.1") {
	const send = await startSignIn(d1, devMailer, ORIGIN, ip, email);
	await send?.();
	return outbox.at(-1) ? lastLink() : null;
}

describe("tokens", () => {
	it("are stored hashed, never as sent", async () => {
		await startConfirmation(d1, devMailer, ORIGIN, "ip", "leo", "leo@example.ch");
		const token = lastLink();
		const rows = await d1.prepare("SELECT token_hash FROM email_tokens").all<{ token_hash: string }>();
		expect(rows.results.map((r) => r.token_hash)).toEqual([await hashToken(token)]);
		expect(rows.results[0]?.token_hash).not.toBe(token);
	});

	it("work once", async () => {
		await startConfirmation(d1, devMailer, ORIGIN, "ip", "leo", "leo@example.ch");
		const token = lastLink();
		expect(await consumeToken(d1, "confirm", token)).toEqual({ player: "leo", email: "leo@example.ch" });
		expect(await consumeToken(d1, "confirm", token)).toBeNull();
	});

	it("expire after 15 minutes", async () => {
		const now = 1_000_000;
		await startConfirmation(d1, devMailer, ORIGIN, "ip", "leo", "leo@example.ch", now);
		const token = lastLink();
		expect(await consumeToken(d1, "confirm", token, now + TOKEN_MS + 1)).toBeNull();
	});

	it("are not spent by looking at them, as mail scanners do", async () => {
		await startConfirmation(d1, devMailer, ORIGIN, "ip", "leo", "leo@example.ch");
		const token = lastLink();
		expect(await peekToken(d1, "confirm", token)).toEqual({ email: "leo@example.ch", handle: "leo" });
		expect(await peekToken(d1, "confirm", token)).not.toBeNull();
		expect(await peekToken(d1, "signin", token)).toBeNull();
		expect(await confirmEmail(d1, token)).toBe(true);
		expect(await peekToken(d1, "confirm", token)).toBeNull();
	});

	it("are mailed as links to the client page", async () => {
		await startConfirmation(d1, devMailer, ORIGIN, "ip", "leo", "leo@example.ch");
		expect(outbox.at(-1)?.text).toContain(`${ORIGIN}/email?do=confirm&token=${lastLink()}`);
	});

	it("are only good for their own purpose", async () => {
		await startConfirmation(d1, devMailer, ORIGIN, "ip", "leo", "leo@example.ch");
		expect(await verifySignIn(d1, lastLink())).toBeNull();
	});
});

describe("recovery email", () => {
	it("stays pending until the link is opened", async () => {
		expect(await startConfirmation(d1, devMailer, ORIGIN, "ip", "leo", "leo@example.ch")).toBe("sent");
		const stored = () => d1.prepare("SELECT recovery_email AS e FROM players WHERE id = 'leo'").first<{ e: string | null }>();
		expect((await stored())?.e).toBeNull();
		expect(await confirmEmail(d1, lastLink())).toBe(true);
		expect((await stored())?.e).toBe("leo@example.ch");
	});

	it("is for contributors only", async () => {
		await addPlayer(d1, "guest", null);
		expect(await startConfirmation(d1, devMailer, ORIGIN, "ip", "guest", "g@example.ch")).toBe("no-handle");
		expect(outbox).toHaveLength(0);
	});

	it("is not given to a second player who confirms the same address", async () => {
		await addPlayer(d1, "ana", "ana", "shared@example.ch");
		await startConfirmation(d1, devMailer, ORIGIN, "ip", "leo", "shared@example.ch");
		expect(await confirmEmail(d1, lastLink())).toBe(false);
	});

	it("is removed with its pending links and sign-in links", async () => {
		await addPlayer(d1, "ana", "ana", "ana@example.ch");
		const token = await signInToken("ana@example.ch");
		await removeEmail(d1, "ana");
		expect(await verifySignIn(d1, token as string)).toBeNull();
	});

	it("normalizes the address", () => {
		expect(emailSchema.parse("  Leo@Example.CH ")).toBe("leo@example.ch");
		expect(emailSchema.safeParse("nope").success).toBe(false);
	});
});

describe("sign-in link", () => {
	beforeEach(async () => {
		await addPlayer(d1, "ana", "ana", "ana@example.ch", "fr");
	});

	it("signs in the owner once, in their language", async () => {
		const token = await signInToken("ana@example.ch");
		expect(outbox.at(-1)?.subject).toBe("Votre lien de connexion");
		expect(await verifySignIn(d1, token as string)).toBe("ana");
		expect(await verifySignIn(d1, token as string)).toBeNull();
	});

	it("looks the same for an unknown address: nothing mailed, nothing returned", async () => {
		const known = await startSignIn(d1, devMailer, ORIGIN, "1.1.1.1", "ana@example.ch");
		const unknown = await startSignIn(d1, devMailer, ORIGIN, "1.1.1.2", "nobody@example.ch");
		expect(typeof known).toBe("function");
		expect(unknown).toBeNull();
		expect(outbox).toHaveLength(0);
	});

	it("does not work after the address changed", async () => {
		const token = await signInToken("ana@example.ch");
		await d1.prepare("UPDATE players SET recovery_email = 'new@example.ch' WHERE id = 'ana'").run();
		expect(await verifySignIn(d1, token as string)).toBeNull();
	});
});

describe("rate limit", () => {
	it("allows a few mails per address, then refuses even for unknown ones", async () => {
		for (let i = 0; i < ADDRESS_LIMIT; i++) expect(await allowMail(d1, "a@example.ch", `ip${i}`, 1000)).toBe(true);
		expect(await allowMail(d1, "a@example.ch", "other", 1000)).toBe(false);
		expect(await allowMail(d1, "b@example.ch", "other", 1000)).toBe(true);
	});

	it("allows a few mails per IP across addresses", async () => {
		for (let i = 0; i < IP_LIMIT; i++) expect(await allowMail(d1, `u${i}@example.ch`, "same", 1000)).toBe(true);
		expect(await allowMail(d1, "fresh@example.ch", "same", 1000)).toBe(false);
	});

	it("forgets after an hour", async () => {
		for (let i = 0; i < ADDRESS_LIMIT + 1; i++) await allowMail(d1, "a@example.ch", `ip${i}`, 1000);
		expect(await allowMail(d1, "a@example.ch", "x", 1000 + 3_600_001)).toBe(true);
	});

	it("keeps no plain address", async () => {
		await allowMail(d1, "secret@example.ch", "ip", 1000);
		const rows = await d1.prepare("SELECT key FROM mail_attempts").all<{ key: string }>();
		expect(rows.results.some((r) => r.key.includes("secret"))).toBe(false);
	});
});

describe("mailer", () => {
	afterEach(() => vi.unstubAllEnvs());
	const env = (vars: Partial<Env>) => vars as Env;

	it("sends through SMTP when it is configured", () => {
		const mailer = mailerFor(env({ SMTP_USER: "hello@party.test", SMTP_PASSWORD: "secret" }));
		expect(mailer).not.toBeNull();
		expect(mailer).not.toBe(devMailer);
	});

	it("logs mail in development without SMTP settings", () => {
		vi.stubEnv("DEV", true);
		expect(mailerFor(env({}))).toBe(devMailer);
	});

	it("is off in production without SMTP settings", () => {
		vi.stubEnv("DEV", false);
		expect(mailerFor(env({}))).toBeNull();
		expect(mailerFor(env({ SMTP_USER: "hello@party.test" }))).toBeNull();
	});
});
