import { routePartykitRequest } from "partyserver";
import { isRoomCode, ROOM_ALPHABET, ROOM_CODE_LENGTH } from "../shared/protocol";
import { atlas, dataset, deletePlayer, evidencePage, exportPlayer, forgetAnswers, me } from "./db/queries";
import { playerIdFromSecret } from "./identity";

export { Party } from "./party";
export { Pulse } from "./pulse";

function newRoomCode(): string {
	const bytes = crypto.getRandomValues(new Uint8Array(ROOM_CODE_LENGTH));
	return [...bytes].map((b) => ROOM_ALPHABET[b % ROOM_ALPHABET.length]).join("");
}

async function playerFrom(request: Request): Promise<string | null> {
	const secret = request.headers.get("x-player-secret");
	return secret ? playerIdFromSecret(secret) : null;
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
	if (path.startsWith("/api/me")) {
		const player = await playerFrom(request);
		if (!player) return new Response("missing player", { status: 401 });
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
			return new Response(null, { status: 204 });
		}
	}
	return new Response("not found", { status: 404 });
}

export default {
	async fetch(request, env) {
		const url = new URL(request.url);
		if (url.pathname.startsWith("/api/")) return api(request, env, url.pathname);
		const party = await routePartykitRequest(request, env, {
			onBeforeConnect: (_req, lobby) => {
				if (lobby.className === "Party" && !isRoomCode(lobby.name)) return new Response("bad room", { status: 400 });
			},
		});
		return party ?? new Response("not found", { status: 404 });
	},
} satisfies ExportedHandler<Env>;
