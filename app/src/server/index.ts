import type { AuthenticationResponseJSON, RegistrationResponseJSON } from "@simplewebauthn/server";
import { routePartykitRequest } from "partyserver";
import { z } from "zod";
import type { AtlasFilter, Features, Scope } from "../shared/api";
import { dayKey } from "../shared/daily";
import { ROUND_LEVELS } from "../shared/levels";
import { isRoomCode, ROOM_ALPHABET, ROOM_CODE_LENGTH } from "../shared/protocol";
import { authenticationOptions, claimHandle, registrationOptions, verifyAuthentication, verifyRegistration } from "./auth";
import { answerDaily, dailyState } from "./daily";
import {
	atlas,
	dataset,
	deletePlayer,
	evidencePage,
	exportPlayer,
	forgetAnswers,
	leaderboard,
	me,
	publicProfile,
	realRounds,
	reportHandle,
} from "./db/queries";
import { upsertPlayer } from "./db/store";
import { confirmEmail, emailSchema, peekToken, removeEmail, startConfirmation, startSignIn, verifySignIn } from "./emailAuth";
import { mailerFor } from "./mail";
import { ogResponse } from "./og";
import { profileSchema } from "./schemas";
import { seoResponse } from "./seo";
import { endAllSessions, endSession, existingSession, PLAYER_HEADER, session, startSession } from "./session";

export { Party } from "./party";
export { Pulse } from "./pulse";

const dailySchema = z.object({ choice: z.string().max(4) });
const emailBody = z.object({ email: emailSchema });
const tokenBody = z.object({ token: z.string().regex(/^[a-f0-9]{64}$/) });
/** Mail endpoints on a deployment without SMTP settings. */
const MAIL_OFF = () => new Response("mail is off", { status: 404 });
const linkBody = tokenBody.extend({ kind: z.enum(["confirm", "signin"]) });
const claimSchema = z.object({ handle: z.string().max(40), credit: z.boolean(), profile: profileSchema });
/** The browser's WebAuthn JSON is checked by the verifier itself; here only its envelope. */
const answerSchema = z.object({ id: z.string().uuid(), response: z.object({ id: z.string() }).passthrough() });

async function body<T>(request: Request, schema: z.ZodType<T>): Promise<T | null> {
	const parsed = schema.safeParse(await request.json().catch(() => null));
	return parsed.success ? parsed.data : null;
}

function newRoomCode(): string {
	const bytes = crypto.getRandomValues(new Uint8Array(ROOM_CODE_LENGTH));
	return [...bytes].map((b) => ROOM_ALPHABET[b % ROOM_ALPHABET.length]).join("");
}

function scopeOf(request: Request): Scope {
	return new URL(request.url).searchParams.get("scope") === "play" ? "play" : "all";
}

function atlasFilterOf(request: Request): AtlasFilter {
	const params = new URL(request.url).searchParams;
	const level = params.get("level");
	const model = params.get("model");
	return {
		level: ROUND_LEVELS.find((l) => l === level),
		model: model || undefined,
	};
}

const vitalsSchema = z.object({
	name: z.enum(["CLS", "FCP", "INP", "LCP", "TTFB"]),
	value: z.number().int().min(0).max(600_000),
	rating: z.enum(["good", "needs-improvement", "poor"]),
	route: z.string().max(40),
	wide: z.boolean(),
});

const clientIp = (request: Request) => request.headers.get("cf-connecting-ip") ?? "local";

async function api(request: Request, env: Env, ctx: ExecutionContext, path: string): Promise<Response> {
	if (path === "/api/party" && request.method === "POST") {
		return Response.json({ code: newRoomCode() });
	}
	if (path === "/api/vitals" && request.method === "POST") {
		// Aggregates only: one structured log line per metric, no identifier, queryable in Workers Logs.
		const vital = await body(request, vitalsSchema);
		if (vital) console.log(JSON.stringify({ vitals: vital }));
		return new Response(null, { status: vital ? 204 : 400 });
	}
	if (path === "/api/daily" && (request.method === "GET" || request.method === "POST")) {
		const s = await session(env.DB, request);
		const now = Date.now();
		const headers: HeadersInit = s.setCookie ? { "Set-Cookie": s.setCookie, "Cache-Control": "no-store" } : { "Cache-Control": "no-store" };
		if (request.method === "GET") {
			const state = await dailyState(env.DB, s.player, dayKey(now), now);
			return state ? Response.json(state, { headers }) : new Response("no puzzle yet", { status: 503, headers });
		}
		const answer = await body(request, dailySchema);
		const state = answer && (await answerDaily(env.DB, s.player, dayKey(now), answer.choice, now));
		return state ? Response.json(state, { headers }) : new Response("bad request", { status: 400, headers });
	}
	if (path === "/api/atlas" && request.method === "GET") {
		return Response.json(await atlas(env.DB, scopeOf(request), atlasFilterOf(request)), { headers: { "Cache-Control": "no-store" } });
	}
	if (path === "/api/rounds" && request.method === "GET") {
		return Response.json({ rounds: await realRounds(env.DB) }, { headers: { "Cache-Control": "no-store" } });
	}
	if (path === "/api/leaderboard" && request.method === "GET") {
		return Response.json(await leaderboard(env.DB, await existingSession(env.DB, request), scopeOf(request)));
	}
	const reportMatch = path.match(/^\/api\/u\/([a-z0-9_]{3,20})\/report$/);
	if (reportMatch && request.method === "POST") {
		const s = await session(env.DB, request);
		await reportHandle(env.DB, reportMatch[1] as string, s.player);
		return new Response(null, { status: 204, headers: s.setCookie ? { "Set-Cookie": s.setCookie } : {} });
	}
	const profileMatch = path.match(/^\/api\/u\/([a-z0-9_]{3,20})$/);
	if (profileMatch && request.method === "GET") {
		const profile = await publicProfile(env.DB, profileMatch[1] as string);
		return profile ? Response.json(profile) : new Response("not found", { status: 404 });
	}
	if (path === "/api/evidence" && request.method === "GET") {
		const q = new URL(request.url).searchParams;
		return Response.json(
			await evidencePage(env.DB, {
				game: q.get("game") ?? undefined,
				canton: q.get("canton") ?? undefined,
				language: q.get("language") ?? undefined,
				outcome: q.get("outcome") ?? undefined,
				source: q.get("source") ?? undefined,
				offset: Number(q.get("offset") ?? 0),
			}),
		);
	}
	if (path === "/api/features" && request.method === "GET") {
		return Response.json({ mail: mailerFor(env) !== null } satisfies Features);
	}
	if (path === "/api/dataset.json" && request.method === "GET") {
		return Response.json(await dataset(env.DB), {
			headers: { "Content-Disposition": 'attachment; filename="apertus-party-dataset.json"' },
		});
	}
	if (path === "/api/session") {
		if (request.method === "DELETE") {
			return new Response(null, { status: 204, headers: { "Set-Cookie": await endSession(env.DB, request) } });
		}
		const s = await session(env.DB, request);
		return Response.json({ player: s.player }, { headers: s.setCookie ? { "Set-Cookie": s.setCookie } : {} });
	}
	if (path === "/api/passkey/login/options" && request.method === "POST") {
		return Response.json(await authenticationOptions(env.DB, request));
	}
	if (path === "/api/passkey/login/verify" && request.method === "POST") {
		const answer = await body(request, answerSchema);
		const player =
			answer && (await verifyAuthentication(env.DB, request, answer.id, answer.response as unknown as AuthenticationResponseJSON));
		if (!player) return new Response("not verified", { status: 401 });
		// This browser now plays as the contributor; its old guest session ends.
		await endSession(env.DB, request);
		const s = await startSession(env.DB, player);
		return Response.json({ player }, { headers: { "Set-Cookie": s.setCookie as string } });
	}
	if (path === "/api/email/link" && request.method === "POST") {
		const mailer = mailerFor(env);
		if (!mailer) return MAIL_OFF();
		const asked = await body(request, emailBody);
		if (!asked) return new Response("bad request", { status: 400 });
		const send = await startSignIn(env.DB, mailer, new URL(request.url).origin, clientIp(request), asked.email);
		if (send) ctx.waitUntil(send().catch((e) => console.error("mail failed", e)));
		return Response.json({ ok: true });
	}
	if (path === "/api/email/peek" && request.method === "POST") {
		const asked = await body(request, linkBody);
		const found = asked && (await peekToken(env.DB, asked.kind, asked.token));
		return found ? Response.json(found) : new Response("invalid link", { status: 404 });
	}
	if (path === "/api/email/verify" && request.method === "POST") {
		const asked = await body(request, tokenBody);
		const player = asked && (await verifySignIn(env.DB, asked.token));
		if (!player) return new Response("invalid link", { status: 400 });
		// This browser now plays as the contributor; its old guest session ends.
		await endSession(env.DB, request);
		const s = await startSession(env.DB, player);
		return Response.json({ player }, { headers: { "Set-Cookie": s.setCookie as string } });
	}
	if (path === "/api/email/confirm" && request.method === "POST") {
		const asked = await body(request, tokenBody);
		return asked && (await confirmEmail(env.DB, asked.token))
			? new Response(null, { status: 204 })
			: new Response("invalid link", { status: 400 });
	}
	if (path.startsWith("/api/me")) {
		const player = await existingSession(env.DB, request);
		if (!player) return new Response("no session", { status: 401 });
		if (path === "/api/me" && request.method === "GET") {
			const data = await me(env.DB, player);
			// Someone who has not played yet is not an error: there is just nothing to show.
			return data ? Response.json(data) : new Response(null, { status: 204 });
		}
		if (path === "/api/me/handle" && request.method === "POST") {
			const claim = await body(request, claimSchema);
			if (!claim) return new Response("bad request", { status: 400 });
			await upsertPlayer(env.DB, { id: player, ...claim.profile });
			const result = await claimHandle(env.DB, player, claim.handle, claim.credit);
			return Response.json(result, { status: result.ok ? 200 : 409 });
		}
		if (path === "/api/me/passkey/options" && request.method === "POST") {
			const options = await registrationOptions(env.DB, request, player);
			return options ? Response.json(options) : new Response("claim a handle first", { status: 409 });
		}
		if (path === "/api/me/passkey/verify" && request.method === "POST") {
			const answer = await body(request, answerSchema);
			const ok =
				answer && (await verifyRegistration(env.DB, request, player, answer.id, answer.response as unknown as RegistrationResponseJSON));
			return ok ? new Response(null, { status: 204 }) : new Response("not verified", { status: 400 });
		}
		if (path === "/api/me/email" && request.method === "POST") {
			const mailer = mailerFor(env);
			if (!mailer) return MAIL_OFF();
			const asked = await body(request, emailBody);
			if (!asked) return new Response("bad request", { status: 400 });
			const sent = await startConfirmation(env.DB, mailer, new URL(request.url).origin, clientIp(request), player, asked.email);
			if (sent === "no-handle") return new Response("claim a handle first", { status: 409 });
			return sent === "sent" ? new Response(null, { status: 204 }) : new Response("try again later", { status: 429 });
		}
		if (path === "/api/me/email" && request.method === "DELETE") {
			await removeEmail(env.DB, player);
			return new Response(null, { status: 204 });
		}
		if (path === "/api/me/export" && request.method === "GET") {
			return Response.json(await exportPlayer(env.DB, player));
		}
		if (path === "/api/me/answers" && request.method === "DELETE") {
			await forgetAnswers(env.DB, player);
			return new Response(null, { status: 204 });
		}
		if (path === "/api/me" && request.method === "DELETE") {
			await deletePlayer(env.DB, player);
			await endAllSessions(env.DB, player);
			return new Response(null, { status: 204, headers: { "Set-Cookie": await endSession(env.DB, request) } });
		}
	}
	return new Response("not found", { status: 404 });
}

export default {
	async fetch(request, env, ctx) {
		const url = new URL(request.url);
		if (url.pathname.startsWith("/api/")) return api(request, env, ctx, url.pathname);
		const card = await ogResponse(request, env, ctx);
		if (card) return card;
		const seo = await seoResponse(request, env);
		if (seo) return seo;
		const party = await routePartykitRequest(request, env, {
			onBeforeConnect: async (req, lobby) => {
				if (lobby.className !== "Party") return;
				if (!isRoomCode(lobby.name)) return new Response("bad room", { status: 400 });
				// The party learns who connects from the session cookie, resolved here.
				const headers = new Headers(req.headers);
				headers.delete(PLAYER_HEADER);
				const player = await existingSession(env.DB, req);
				if (player) headers.set(PLAYER_HEADER, player);
				return new Request(req, { headers });
			},
		});
		return party ?? new Response("not found", { status: 404 });
	},
} satisfies ExportedHandler<Env>;
