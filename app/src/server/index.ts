import { routePartykitRequest } from "partyserver";
import { isRoomCode, ROOM_ALPHABET, ROOM_CODE_LENGTH } from "../shared/protocol";
import { atlas, dataset, deletePlayer, evidencePage, exportPlayer, forgetAnswers, me } from "./db/queries";
import { endAllSessions, endSession, existingSession, PLAYER_HEADER, session } from "./session";

export { Party } from "./party";
export { Pulse } from "./pulse";

function newRoomCode(): string {
	const bytes = crypto.getRandomValues(new Uint8Array(ROOM_CODE_LENGTH));
	return [...bytes].map((b) => ROOM_ALPHABET[b % ROOM_ALPHABET.length]).join("");
}

async function api(request: Request, env: Env, path: string): Promise<Response> {
	if (path === "/api/party" && request.method === "POST") {
		return Response.json({ code: newRoomCode() });
	}
	if (path === "/api/atlas" && request.method === "GET") {
		return Response.json(await atlas(env.DB), { headers: { "Cache-Control": "no-store" } });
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
	if (path.startsWith("/api/me")) {
		const player = await existingSession(env.DB, request);
		if (!player) return new Response("no session", { status: 401 });
		if (path === "/api/me" && request.method === "GET") {
			const data = await me(env.DB, player);
			return data ? Response.json(data) : new Response("unknown player", { status: 404 });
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
	async fetch(request, env) {
		const url = new URL(request.url);
		if (url.pathname.startsWith("/api/")) return api(request, env, url.pathname);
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
