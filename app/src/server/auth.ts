import {
	type AuthenticationResponseJSON,
	type AuthenticatorTransport,
	generateAuthenticationOptions,
	generateRegistrationOptions,
	type RegistrationResponseJSON,
	verifyAuthenticationResponse,
	verifyRegistrationResponse,
} from "@simplewebauthn/server";
import { isoBase64URL } from "@simplewebauthn/server/helpers";
import { and, eq, gt, lt, ne } from "drizzle-orm";
import { HANDLE_HOLD_MS, type HandleProblem, handleProblem, normalizeHandle } from "../shared/handle";
import { challenges, passkeys, players, retiredHandles } from "./db/schema";
import { db } from "./db/store";

/**
 * Contributors: a guest claims a public handle, then saves it with a passkey
 * so they can sign in on other devices. No passwords; a recovery email is optional.
 */
const CHALLENGE_MS = 5 * 60 * 1000;
const RP_NAME = "Apertus Party";

function relyingParty(request: Request) {
	const url = new URL(request.url);
	return { rpID: url.hostname, origin: url.origin };
}

export type ClaimResult = { ok: true; handle: string } | { ok: false; problem: HandleProblem | "taken" | "unknown-player" };

/** Claim or change the player's handle, and whether to credit it publicly. A replaced handle is held for its owner. */
export async function claimHandle(d1: D1Database, player: string, raw: string, credit: boolean): Promise<ClaimResult> {
	const handle = normalizeHandle(raw);
	const problem = handleProblem(handle);
	if (problem) return { ok: false, problem };
	const d = db(d1);
	const now = Date.now();
	const [owner, held, current] = await Promise.all([
		d
			.select({ id: players.id })
			.from(players)
			.where(and(eq(players.handle, handle), ne(players.id, player)))
			.get(),
		d
			.select({ id: retiredHandles.playerId })
			.from(retiredHandles)
			.where(
				and(eq(retiredHandles.handle, handle), ne(retiredHandles.playerId, player), gt(retiredHandles.retiredAt, now - HANDLE_HOLD_MS)),
			)
			.get(),
		d.select({ handle: players.handle }).from(players).where(eq(players.id, player)).get(),
	]);
	if (!current) return { ok: false, problem: "unknown-player" };
	if (owner || held) return { ok: false, problem: "taken" };
	const retire =
		current.handle && current.handle !== handle
			? [
					d
						.insert(retiredHandles)
						.values({ handle: current.handle, playerId: player, retiredAt: now })
						.onConflictDoUpdate({ target: retiredHandles.handle, set: { playerId: player, retiredAt: now } }),
				]
			: [];
	await d.batch([
		d.update(players).set({ handle, credit }).where(eq(players.id, player)),
		d.delete(retiredHandles).where(eq(retiredHandles.handle, handle)),
		...retire,
	]);
	return { ok: true, handle };
}

async function saveChallenge(d1: D1Database, challenge: string, player: string | null): Promise<string> {
	const d = db(d1);
	const now = Date.now();
	await d.delete(challenges).where(lt(challenges.expiresAt, now));
	const id = crypto.randomUUID();
	await d.insert(challenges).values({ id, challenge, playerId: player, expiresAt: now + CHALLENGE_MS });
	return id;
}

async function takeChallenge(d1: D1Database, id: string) {
	const d = db(d1);
	const row = await d.select().from(challenges).where(eq(challenges.id, id)).get();
	if (!row) return null;
	await d.delete(challenges).where(eq(challenges.id, id));
	return row.expiresAt > Date.now() ? row : null;
}

/** Options for creating a passkey; the player must have claimed a handle first. */
export async function registrationOptions(d1: D1Database, request: Request, player: string) {
	const d = db(d1);
	const profile = await d.select().from(players).where(eq(players.id, player)).get();
	if (!profile?.handle) return null;
	const existing = await d.select().from(passkeys).where(eq(passkeys.playerId, player));
	const options = await generateRegistrationOptions({
		rpName: RP_NAME,
		rpID: relyingParty(request).rpID,
		userName: `@${profile.handle}`,
		userDisplayName: profile.name,
		userID: new Uint8Array(new TextEncoder().encode(player)),
		attestationType: "none",
		excludeCredentials: existing.map((p) => ({ id: p.id, transports: p.transports as AuthenticatorTransport[] })),
		authenticatorSelection: { residentKey: "required", userVerification: "preferred" },
	});
	return { id: await saveChallenge(d1, options.challenge, player), options };
}

export async function verifyRegistration(d1: D1Database, request: Request, player: string, id: string, response: RegistrationResponseJSON) {
	const pending = await takeChallenge(d1, id);
	if (!pending || pending.playerId !== player) return false;
	const { rpID, origin } = relyingParty(request);
	const result = await verifyRegistrationResponse({
		response,
		expectedChallenge: pending.challenge,
		expectedOrigin: origin,
		expectedRPID: rpID,
	}).catch(() => null);
	if (!result?.verified) return false;
	const { credential } = result.registrationInfo;
	await db(d1)
		.insert(passkeys)
		.values({
			id: credential.id,
			playerId: player,
			publicKey: isoBase64URL.fromBuffer(credential.publicKey),
			counter: credential.counter,
			transports: credential.transports ?? [],
			createdAt: Date.now(),
		});
	return true;
}

/** Options for signing in with any passkey on this device (discoverable credentials). */
export async function authenticationOptions(d1: D1Database, request: Request) {
	const options = await generateAuthenticationOptions({ rpID: relyingParty(request).rpID, userVerification: "preferred" });
	return { id: await saveChallenge(d1, options.challenge, null), options };
}

/** The player a passkey belongs to, when its signature checks out. */
export async function verifyAuthentication(d1: D1Database, request: Request, id: string, response: AuthenticationResponseJSON) {
	const pending = await takeChallenge(d1, id);
	if (!pending) return null;
	const d = db(d1);
	const stored = await d.select().from(passkeys).where(eq(passkeys.id, response.id)).get();
	if (!stored) return null;
	const { rpID, origin } = relyingParty(request);
	const result = await verifyAuthenticationResponse({
		response,
		expectedChallenge: pending.challenge,
		expectedOrigin: origin,
		expectedRPID: rpID,
		credential: {
			id: stored.id,
			publicKey: isoBase64URL.toBuffer(stored.publicKey),
			counter: stored.counter,
			transports: stored.transports,
		},
	}).catch(() => null);
	if (!result?.verified) return null;
	await d.update(passkeys).set({ counter: result.authenticationInfo.newCounter }).where(eq(passkeys.id, stored.id));
	return stored.playerId;
}
