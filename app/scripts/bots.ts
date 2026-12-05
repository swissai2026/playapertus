/**
 * Headless players for end-to-end checks against a running server.
 *
 *   bun scripts/bots.ts --players 4 --game impostor [--code ABCD] [--flaky]
 *
 * Bots join a party, the first one hosts and starts the game, everyone
 * answers and votes, and with --flaky one bot drops and reconnects mid-game.
 * Pass --code to fill an existing party (e.g. one open in a browser).
 */
import PartySocket from "partysocket";
import type { CantonCode } from "../src/shared/cantons";
import type { GameId } from "../src/shared/games";
import type { ClientMessage, RoomView, ServerMessage } from "../src/shared/protocol";
import { parseArgs } from "./args";

const args = parseArgs();

const host = args.get("host") ?? "localhost:5173";
const count = Number(args.get("players") ?? 3);
const game = (args.get("game") ?? "impostor") as GameId;
const flaky = args.has("flaky");
const join = args.get("code");
const timeoutMs = Number(args.get("timeout") ?? 600_000);

const NAMES = ["Heidi", "Luca", "Noémie", "Ueli", "Chiara", "Mattia", "Léa", "Reto", "Giulia", "Jonas"];
const CANTONS: CantonCode[] = ["VD", "ZH", "TI", "BE", "GE", "LU", "VS", "GR", "BS", "FR"];
const LINES = [
	"chuis en retard de 10 min, commande-moi une bière stp",
	"bin grad no im zug, bstell mer es bier",
	"arrivo tra dieci minuti, ordinami una birra",
	"sorry 10min late, grab me a drink pls",
	"ça joue, j'arrive tout de suite",
	"hoi zäme, bin glii dä",
];

/** Short fill-in answers, so some bots agree with each other. */
const WORDS = ["slow", "punctual", "rich", "fondue", "polite", "slow", "cheese"];

function pick<T>(items: T[]): T {
	return items[Math.floor(Math.random() * items.length)] as T;
}

function secret(): string {
	return [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, "0")).join("");
}

interface Bot {
	name: string;
	ws: PartySocket;
	room: RoomView | null;
	acted: Set<string>;
}

function log(...parts: unknown[]) {
	console.log(new Date().toISOString().slice(11, 19), ...parts);
}

async function main() {
	const code = join ?? ((await (await fetch(`http://${host}/api/party`, { method: "POST" })).json()) as { code: string }).code;
	log(`party ${code}  (open http://${host}/p/${code}?screen=1 to watch)`);
	let lastStage = "";
	let finished = false;
	const bots: Bot[] = [];

	const connect = (name: string, canton: CantonCode, key: string): Bot => {
		const ws = new PartySocket({ host, party: "party", room: code, query: { secret: key, role: "player" } });
		const bot: Bot = { name, ws, room: null, acted: new Set() };
		ws.addEventListener("open", () => {
			const profile = { name, canton, locale: "en" as const, share: Math.random() < 0.5 };
			ws.send(JSON.stringify({ t: "profile", profile } satisfies ClientMessage));
		});
		ws.addEventListener("message", (e) => {
			const msg = JSON.parse(String(e.data)) as ServerMessage;
			if (msg.t === "error") log(`${name} error`, msg.code);
			if (msg.t !== "room") return;
			bot.room = msg.room;
			if (bot === bots[0]) {
				const s = msg.room.stage;
				const phase = s.kind === "game" ? `${s.game} r${s.round} ${s.phase}` : s.kind;
				if (phase !== lastStage) {
					lastStage = phase;
					log(
						"stage:",
						phase,
						`players: ${msg.room.players.map((p) => `${p.name}${p.connected ? "" : "(away)"}${p.host ? "*" : ""}=${p.score}`).join(" ")}`,
					);
				}
				if (s.kind === "podium") {
					log("podium", JSON.stringify(s.standings.map((x) => [x.name, x.score])), "apertus", s.apertusScore);
					finished = true;
				}
			}
			play(bot);
		});
		return bot;
	};

	const play = (bot: Bot) => {
		const room = bot.room;
		if (!room) return;
		const me = room.players.find((p) => p.id === room.you);
		const s = room.stage;
		if (s.kind === "lobby" && me?.host && room.players.filter((p) => p.connected).length >= count && !bot.acted.has("start")) {
			bot.acted.add("start");
			setTimeout(() => bot.ws.send(JSON.stringify({ t: "start", game } satisfies ClientMessage)), 500);
			return;
		}
		if (s.kind === "intro" && me && !s.ready.includes(me.id) && !bot.acted.has("ready")) {
			bot.acted.add("ready");
			setTimeout(() => bot.ws.send(JSON.stringify({ t: "ready" } satisfies ClientMessage)), 500 + Math.random() * 2000);
			return;
		}
		if (s.kind !== "game" || !me) return;
		const view = s.view as Record<string, unknown> & { phase: string };
		const key = `${s.round}:${view.phase}`;
		if (bot.acted.has(key)) return;
		const act = (action: unknown) => {
			bot.acted.add(key);
			setTimeout(() => bot.ws.send(JSON.stringify({ t: "act", action } satisfies ClientMessage)), 300 + Math.random() * 1500);
		};
		switch (view.phase) {
			case "write": {
				const writers = (view.writers as string[] | undefined) ?? (typeof view.subject === "string" ? [view.subject] : [me.id]);
				if (writers.includes(me.id) && !view.mine) act({ type: "write", text: pick(game === "cliche" ? WORDS : LINES) });
				break;
			}
			case "match": {
				const options = (view.options as { key: string }[]).filter((o) => o.key !== view.own);
				if (view.author !== me.id && options.length && view.mine === null) act({ type: "match", option: pick(options).key });
				break;
			}
			case "guess": {
				if (view.subject !== me.id && view.mine === null) act({ type: "guess", canton: pick(CANTONS) });
				break;
			}
			case "vote": {
				const options = (view.options as { key: string }[]).filter((o) => o.key !== view.own);
				if (options.length && view.mine === null) act({ type: "vote", option: pick(options).key });
				break;
			}
		}
	};

	for (let i = 0; i < count; i++) {
		bots.push(connect(NAMES[i % NAMES.length] as string, CANTONS[i % CANTONS.length] as CantonCode, secret()));
		await new Promise((r) => setTimeout(r, 150));
	}

	if (flaky && bots.length > 1) {
		const victim = bots[bots.length - 1] as Bot;
		setTimeout(() => {
			log(`${victim.name} drops`);
			victim.ws.close();
			setTimeout(() => {
				log(`${victim.name} reconnects`);
				victim.ws.reconnect();
			}, 4000);
		}, 12_000);
	}

	const started = Date.now();
	while (!finished && Date.now() - started < timeoutMs) await new Promise((r) => setTimeout(r, 500));
	for (const b of bots) b.ws.close();
	if (!finished) {
		log("TIMEOUT: game did not finish");
		process.exit(1);
	}
	log("ok");
	process.exit(0);
}

void main();
