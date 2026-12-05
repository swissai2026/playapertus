import { z } from "zod";
import { isLocale } from "../shared/locale";
import { composeMail, type Mailer, type MailKind } from "./mail";

/**
 * Recovery email: an optional address that confirms itself with a link and
 * later signs the contributor in without a passkey. Tokens are random, stored
 * hashed, valid for 15 minutes and usable once.
 */
export const TOKEN_MS = 15 * 60 * 1000;
const WINDOW_MS = 60 * 60 * 1000;
/** Mails per address and per IP in one window. */
export const ADDRESS_LIMIT = 3;
export const IP_LIMIT = 10;

export const emailSchema = z.string().trim().toLowerCase().pipe(z.email().max(254));

async function sha256(text: string): Promise<string> {
	const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
	return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export const hashToken = sha256;

function newToken(): string {
	return [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function issue(d1: D1Database, kind: MailKind, player: string, email: string, now: number): Promise<string> {
	const token = newToken();
	await d1
		.prepare("INSERT INTO email_tokens (token_hash, kind, player_id, email, expires_at) VALUES (?, ?, ?, ?, ?)")
		.bind(await hashToken(token), kind, player, email, now + TOKEN_MS)
		.run();
	return token;
}

/** Spend a token: gone after the first use, whether or not it was still valid. */
export async function consumeToken(d1: D1Database, kind: MailKind, token: string, now = Date.now()) {
	const row = await d1
		.prepare("DELETE FROM email_tokens WHERE token_hash = ? AND kind = ? RETURNING player_id AS player, email, expires_at AS expiresAt")
		.bind(await hashToken(token), kind)
		.first<{ player: string; email: string; expiresAt: number }>();
	return row && row.expiresAt > now ? { player: row.player, email: row.email } : null;
}

/** What a link is for, without spending it: mail scanners open links, so only a button press on the page spends one. */
export async function peekToken(d1: D1Database, kind: MailKind, token: string, now = Date.now()) {
	const row = await d1
		.prepare(
			`SELECT t.email AS email, p.handle AS handle FROM email_tokens t JOIN players p ON p.id = t.player_id
			 WHERE t.token_hash = ? AND t.kind = ? AND t.expires_at > ?`,
		)
		.bind(await hashToken(token), kind, now)
		.first<{ email: string; handle: string | null }>();
	return row ?? null;
}

/** Count this request against its address and IP; false when either has used up its mails. Nothing about the address is kept in plain text. */
export async function allowMail(d1: D1Database, email: string, ip: string, now = Date.now()): Promise<boolean> {
	const keys = [`addr:${await sha256(email)}`, `ip:${ip}`];
	const since = now - WINDOW_MS;
	await d1.prepare("DELETE FROM mail_attempts WHERE at <= ?").bind(since).run();
	const counts = await Promise.all(
		keys.map((key) => d1.prepare("SELECT COUNT(*) AS n FROM mail_attempts WHERE key = ?").bind(key).first<{ n: number }>()),
	);
	await d1.batch(keys.map((key) => d1.prepare("INSERT INTO mail_attempts (key, at) VALUES (?, ?)").bind(key, now)));
	return (counts[0]?.n ?? 0) < ADDRESS_LIMIT && (counts[1]?.n ?? 0) < IP_LIMIT;
}

async function localeOf(d1: D1Database, player: string) {
	const row = await d1.prepare("SELECT locale FROM players WHERE id = ?").bind(player).first<{ locale: string }>();
	return isLocale(row?.locale) ? row.locale : "en";
}

function link(origin: string, kind: MailKind, token: string): string {
	return `${origin}/email?do=${kind}&token=${token}`;
}

/** Mail a confirmation link for a new recovery address; it replaces any pending one. Only contributors can have one. */
export async function startConfirmation(
	d1: D1Database,
	mailer: Mailer,
	origin: string,
	ip: string,
	player: string,
	email: string,
	now = Date.now(),
): Promise<"sent" | "limited" | "no-handle"> {
	const owner = await d1.prepare("SELECT handle FROM players WHERE id = ?").bind(player).first<{ handle: string | null }>();
	if (!owner?.handle) return "no-handle";
	if (!(await allowMail(d1, email, ip, now))) return "limited";
	await d1.prepare("DELETE FROM email_tokens WHERE player_id = ? AND kind = 'confirm'").bind(player).run();
	const token = await issue(d1, "confirm", player, email, now);
	await mailer.send(composeMail("confirm", await localeOf(d1, player), email, link(origin, "confirm", token)));
	return "sent";
}

/** Make the confirmed address the player's recovery email. False for a spent or expired link, or an address another player confirmed first. */
export async function confirmEmail(d1: D1Database, token: string, now = Date.now()): Promise<boolean> {
	const spent = await consumeToken(d1, "confirm", token, now);
	if (!spent) return false;
	const saved = await d1
		.prepare("UPDATE players SET recovery_email = ? WHERE id = ?")
		.bind(spent.email, spent.player)
		.run()
		.then(() => true)
		.catch(() => false);
	if (saved) await d1.prepare("DELETE FROM email_tokens WHERE player_id = ?").bind(spent.player).run();
	return saved;
}

/** Forget the recovery address and everything pending for it. */
export async function removeEmail(d1: D1Database, player: string) {
	await d1.batch([
		d1.prepare("UPDATE players SET recovery_email = NULL WHERE id = ?").bind(player),
		d1.prepare("DELETE FROM email_tokens WHERE player_id = ?").bind(player),
	]);
}

/**
 * Mail a sign-in link when the address belongs to a contributor. Callers answer
 * the same either way; the returned promise is the mail still to send, so the
 * response does not wait on it.
 */
export async function startSignIn(
	d1: D1Database,
	mailer: Mailer,
	origin: string,
	ip: string,
	email: string,
	now = Date.now(),
): Promise<(() => Promise<void>) | null> {
	if (!(await allowMail(d1, email, ip, now))) return null;
	const owner = await d1.prepare("SELECT id FROM players WHERE recovery_email = ?").bind(email).first<{ id: string }>();
	if (!owner) return null;
	const token = await issue(d1, "signin", owner.id, email, now);
	const mail = composeMail("signin", await localeOf(d1, owner.id), email, link(origin, "signin", token));
	return () => mailer.send(mail);
}

/** The player a sign-in link belongs to, if it is valid and still matches their address. */
export async function verifySignIn(d1: D1Database, token: string, now = Date.now()): Promise<string | null> {
	const spent = await consumeToken(d1, "signin", token, now);
	if (!spent) return null;
	const owner = await d1.prepare("SELECT id FROM players WHERE id = ? AND recovery_email = ?").bind(spent.player, spent.email).first();
	return owner ? spent.player : null;
}
