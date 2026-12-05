import { eq } from "drizzle-orm";
import { sessions } from "./db/schema";
import { db } from "./db/store";

/**
 * Every browser gets a player on its first visit: a random id, and a session
 * cookie the page's scripts cannot read. Only a hash of the token is stored,
 * so a database leak does not hand out sessions.
 */
const COOKIE = "ap_session";

/** Header the Worker sets for the party object after resolving the cookie; never taken from the browser. */
export const PLAYER_HEADER = "x-player";
const YEAR_S = 365 * 24 * 3600;
/** Write last_seen at most this often, not on every request. */
const TOUCH_MS = 60 * 60 * 1000;

function hex(bytes: Uint8Array): string {
	return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function hash(token: string): Promise<string> {
	return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token))));
}

function tokenFrom(request: Request): string | null {
	const header = request.headers.get("cookie") ?? "";
	const match = header.match(new RegExp(`(?:^|;\\s*)${COOKIE}=([a-f0-9]{64})`));
	return match?.[1] ?? null;
}

function cookie(token: string, maxAge: number): string {
	return `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}

export interface Session {
	player: string;
	/** Set when the session was just created and the browser must store it. */
	setCookie: string | null;
}

/** The player behind a request's cookie, if the session exists. */
export async function existingSession(d1: D1Database, request: Request): Promise<string | null> {
	const token = tokenFrom(request);
	if (!token) return null;
	const tokenHash = await hash(token);
	const row = await db(d1).select().from(sessions).where(eq(sessions.tokenHash, tokenHash)).get();
	if (!row) return null;
	const now = Date.now();
	if (now - row.lastSeen > TOUCH_MS) await db(d1).update(sessions).set({ lastSeen: now }).where(eq(sessions.tokenHash, tokenHash));
	return row.playerId;
}

/** The request's session, or a brand new player and session. */
export async function session(d1: D1Database, request: Request): Promise<Session> {
	const player = await existingSession(d1, request);
	if (player) return { player, setCookie: null };
	return startSession(d1, hex(crypto.getRandomValues(new Uint8Array(8))));
}

/** A new session for a player, e.g. a guest's first visit or a sign-in on another device. */
export async function startSession(d1: D1Database, player: string): Promise<Session> {
	const token = hex(crypto.getRandomValues(new Uint8Array(32)));
	const now = Date.now();
	await db(d1)
		.insert(sessions)
		.values({ tokenHash: await hash(token), playerId: player, createdAt: now, lastSeen: now });
	return { player, setCookie: cookie(token, YEAR_S) };
}

/** Forget this browser: drop its session and clear the cookie. */
export async function endSession(d1: D1Database, request: Request): Promise<string> {
	const token = tokenFrom(request);
	if (token)
		await db(d1)
			.delete(sessions)
			.where(eq(sessions.tokenHash, await hash(token)));
	return cookie("", 0);
}

/** Every session of a player, e.g. when they delete their account. */
export async function endAllSessions(d1: D1Database, player: string) {
	await db(d1).delete(sessions).where(eq(sessions.playerId, player));
}
