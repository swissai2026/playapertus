import type { startAuthentication, startRegistration } from "@simplewebauthn/browser";

/** Passkeys are rare: the WebAuthn helper loads only when one is used. */
const webauthn = () => import("@simplewebauthn/browser");

import type { AtlasData, AtlasFilter, Features, Leaderboard, MeData, PublicProfile, Scope } from "../../shared/api";
import type { DailyState } from "../../shared/daily";
import type { HandleProblem } from "../../shared/handle";
import type { Profile } from "../../shared/protocol";

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
	const res = await fetch(path, init);
	if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
	return (res.status === 204 ? null : await res.json()) as T;
}

function post<T>(path: string, body?: unknown): Promise<T> {
	return request<T>(path, {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: body === undefined ? undefined : JSON.stringify(body),
	});
}

export type ClaimResult = { ok: true; handle: string } | { ok: false; problem: HandleProblem | "taken" | "unknown-player" };

export const api = {
	createParty: () => post<{ code: string }>("/api/party"),
	daily: () => request<DailyState>("/api/daily"),
	answerDaily: (choice: string) => post<DailyState>("/api/daily", { choice }),
	rounds: () => request<{ rounds: number }>("/api/rounds"),
	atlas: (scope: Scope, filter: AtlasFilter = {}) => {
		const params = new URLSearchParams({ scope });
		if (filter.level) params.set("level", filter.level);
		if (filter.model) params.set("model", filter.model);
		return request<AtlasData>(`/api/atlas?${params}`);
	},
	leaderboard: (scope: Scope) => request<Leaderboard>(`/api/leaderboard?scope=${scope}`),
	profile: (handle: string) => request<PublicProfile>(`/api/u/${handle}`),
	async report(handle: string): Promise<void> {
		await fetch(`/api/u/${handle}/report`, { method: "POST" });
	},
	features: () => request<Features>("/api/features"),
	me: () => request<MeData | null>("/api/me"),
	exportMe: () => request<unknown>("/api/me/export"),
	forgetAnswers: () => request<null>("/api/me/answers", { method: "DELETE" }),
	deleteMe: () => request<null>("/api/me", { method: "DELETE" }),
	/** Mail a confirmation link for a recovery address. */
	setEmail: (email: string) => post<null>("/api/me/email", { email }),
	removeEmail: () => request<null>("/api/me/email", { method: "DELETE" }),
	/** Mail a sign-in link; the answer is the same whether or not the address belongs to anyone. */
	emailLink: (email: string) => post<{ ok: true }>("/api/email/link", { email }),
	/** What a mailed link is for, without using it up. */
	peekEmailLink: (kind: "confirm" | "signin", token: string) =>
		post<{ email: string; handle: string | null }>("/api/email/peek", { kind, token }),
	verifyEmailLink: (token: string) => post<{ player: string }>("/api/email/verify", { token }),
	confirmEmailLink: (token: string) => post<null>("/api/email/confirm", { token }),

	/** Claim or change the public handle; a taken or invalid handle comes back as a problem, not an error. */
	async claimHandle(handle: string, credit: boolean, profile: Profile): Promise<ClaimResult> {
		const res = await fetch("/api/me/handle", {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify({ handle, credit, profile }),
		});
		if (res.status !== 200 && res.status !== 409) throw new Error(`${res.status}`);
		return res.json() as Promise<ClaimResult>;
	},

	/** Create a passkey for the signed-in player on this device. */
	async addPasskey() {
		const { id, options } = await post<{ id: string; options: Parameters<typeof startRegistration>[0]["optionsJSON"] }>(
			"/api/me/passkey/options",
		);
		const response = await (await webauthn()).startRegistration({ optionsJSON: options });
		await post<null>("/api/me/passkey/verify", { id, response });
	},

	/** Sign this browser in as the owner of a passkey; the server swaps the session cookie. */
	async signIn() {
		const { id, options } = await post<{ id: string; options: Parameters<typeof startAuthentication>[0]["optionsJSON"] }>(
			"/api/passkey/login/options",
		);
		const response = await (await webauthn()).startAuthentication({ optionsJSON: options });
		return post<{ player: string }>("/api/passkey/login/verify", { id, response });
	},
};
