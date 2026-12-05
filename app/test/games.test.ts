import { describe, expect, it } from "vitest";
import { BOT_CANTONS, botMove } from "../scripts/autoplay";
import type { Apertus, ChatOptions } from "../src/server/apertus";
import { type GamePlayer, mulberry32 } from "../src/server/engine";
import { GAME_SERVERS } from "../src/server/games";
import { GameRunner } from "../src/server/runner";
import { GAME_IDS, type GameId } from "../src/shared/games";

/** Plausible model output for every call a game makes. */
const REPLIES: Record<string, string> = {
	"impostor.play": "bin grad no im zug, chume glii",
	"impostor.analyse": '{"reason": "too tidy for a phone", "comment": {"en": "Caught!", "fr": "Eh!", "de": "Hoppla!", "it": "Ops!"}}',
	"bluff.guess": '{"pick": "A"}',
	"wherefrom.guess": '{"canton": "ZH", "clues": "Züritüütsch spelling"}',
	"telephone.detect": "gsw",
	"telephone.translate": "Ich bin im Zug, bestell mir ein Bier",
};

const usage = { promptTokens: 1, completionTokens: 1, reasoningTokens: 0, cachedTokens: 0 };
const result = (text: string, tokens: { token: string; probability: number; top: { token: string; probability: number }[] }[] = []) => ({
	text,
	model: "fake",
	usage,
	latencyMs: 1,
	tokens,
});

const working = {
	model: "fake",
	chat: async (_messages: unknown, options: ChatOptions) => result(REPLIES[options.purpose] ?? "ok"),
	complete: async (_prefix: string, options: ChatOptions) =>
		options.purpose === "cliche.rank"
			? result(" slow", [
					{
						token: " slow",
						probability: 0.5,
						top: [
							{ token: " slow", probability: 0.5 },
							{ token: " pun", probability: 0.3 },
							{ token: " the", probability: 0.1 },
						],
					},
				])
			: result("ctual.", [
					{ token: "ctual", probability: 0.9, top: [] },
					{ token: ".", probability: 0.9, top: [] },
				]),
} as unknown as Apertus;

const broken = {
	model: "fake",
	chat: async () => Promise.reject(new Error("gateway down")),
	complete: async () => Promise.reject(new Error("gateway down")),
} as unknown as Apertus;

const players: GamePlayer[] = ["Heidi", "Luca", "Noémie", "Ueli"].map((name, i) => ({
	id: `p${i}`,
	name,
	canton: BOT_CANTONS[i] ?? null,
	locale: (["fr", "de", "it", "en"] as const)[i] ?? "en",
	share: true,
	connected: true,
}));

/** Play a whole game: everyone moves when they can, otherwise the clock runs out. */
async function play(game: GameId, apertus: Apertus) {
	const jobs: [number, () => Promise<unknown>][] = [];
	const evidence: unknown[] = [];
	const runner = new GameRunner(`smoke-${game}`, game, GAME_SERVERS[game], apertus, {
		record: () => {},
		run: (job, work) => jobs.push([job, work]),
		emit: (_id, draft) => evidence.push(draft),
		amend: () => {},
	});
	const random = mulberry32(7);
	const moved = new Set<string>();
	const phases = new Set<string>();
	let now = 0;
	runner.start(players, now, 42);
	for (let step = 0; step < 500 && !runner.finished; step++) {
		now += 1000;
		for (let job = jobs.shift(); job; job = jobs.shift()) {
			const [id, work] = job;
			await work().then(
				(value) => runner.settle(id, true, value, now),
				(error) => runner.settle(id, false, String(error), now),
			);
		}
		if (runner.finished) break;
		phases.add(runner.phase);
		expect(() => JSON.stringify(runner.view(null, now))).not.toThrow();
		let acted = false;
		for (const p of players) {
			const view = runner.view(p.id, now) as (Record<string, unknown> & { phase: string }) | null;
			const key = `${p.id}:${runner.round}:${view?.phase}`;
			if (!view || moved.has(key)) continue;
			const action = botMove(game, view, p.id, random);
			if (!action) continue;
			moved.add(key);
			runner.act(p.id, action, now);
			acted = true;
		}
		if (!acted && jobs.length === 0) runner.timeout(now);
	}
	return { runner, evidence, phases };
}

describe("every game", () => {
	it.each(GAME_IDS)("%s plays to the end and records evidence", async (game) => {
		const { runner, evidence, phases } = await play(game, working);
		expect(runner.finished).toBe(true);
		expect(phases.has("reveal")).toBe(true);
		expect(evidence.length).toBeGreaterThan(0);
		expect(Object.values(runner.scores).some((n) => n > 0)).toBe(true);
	});

	it.each(GAME_IDS)("%s still finishes when Apertus is down", async (game) => {
		const { runner } = await play(game, broken);
		expect(runner.finished).toBe(true);
	});
});

describe("bluff", () => {
	it("merges bluffs that read the same into one option for all their writers", async () => {
		const jobs: number[] = [];
		const runner = new GameRunner("bluff-same", "bluff", GAME_SERVERS.bluff, working, {
			record: () => {},
			run: (job) => jobs.push(job),
			emit: () => {},
			amend: () => {},
		});
		runner.start(players, 0, 42);
		runner.act("p0", { type: "write", text: "A small cheese" }, 1);
		runner.act("p1", { type: "write", text: "a small  cheese!" }, 1);
		runner.act("p2", { type: "write", text: "A cow bell" }, 1);
		runner.act("p3", { type: "write", text: "A mountain hut" }, 1);
		type Vote = { phase: string; options: { key: string; text: string }[]; own: string | null };
		const view = (id: string) => runner.view(id, 2) as Vote;
		expect(view("p2").phase).toBe("vote");
		expect(view("p2").options).toHaveLength(4);
		const cheese = view("p0").own as string;
		expect(view("p1").own).toBe(cheese);

		runner.act("p1", { type: "vote", option: cheese }, 3);
		expect(runner.view("p1", 3)).toMatchObject({ mine: null });
		runner.act("p1", { type: "vote", option: view("p2").own as string }, 3);
		runner.act("p2", { type: "vote", option: cheese }, 3);
		runner.act("p3", { type: "vote", option: cheese }, 3);
		runner.act("p0", { type: "vote", option: view("p2").own as string }, 3);
		for (const job of jobs) runner.settle(job, false, "Apertus is down", 4);
		const reveal = runner.view(null, 4) as { phase: string; options: { key: string; authors: string[] }[]; points: Record<string, number> };
		expect(reveal.phase).toBe("reveal");
		expect(reveal.options.find((o) => o.key === cheese)?.authors).toEqual(["p0", "p1"]);
		expect(reveal.points.p0).toBe(reveal.points.p1);
		expect(reveal.points.p0).toBeGreaterThanOrEqual(100);
	});
});
