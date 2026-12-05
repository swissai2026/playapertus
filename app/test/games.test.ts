import { describe, expect, it } from "vitest";
import { BOT_CANTONS, botMove } from "../scripts/autoplay";
import type { Apertus } from "../src/server/apertus";
import { createFakeApertus } from "../src/server/apertus-fake";
import { CLICHES, EXPRESSIONS, SITUATIONS } from "../src/server/content";
import { type GamePlayer, mulberry32 } from "../src/server/engine";
import { GAME_SERVERS } from "../src/server/games";
import { canKnow, clichesFor, fairExpressions, personasFor, situationsFor } from "../src/server/games/coverage";
import { GameRunner } from "../src/server/runner";
import { GAME_IDS, type GameId } from "../src/shared/games";
import { defaultLanguages } from "../src/shared/languages";
import { ROUND_LEVELS, roundLevels } from "../src/shared/levels";

const working = createFakeApertus();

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
	languages: defaultLanguages(BOT_CANTONS[i] ?? null, (["fr", "de", "it", "en"] as const)[i] ?? "en"),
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
		for (const e of evidence as { item: string | null; level: string }[]) {
			expect(ROUND_LEVELS).toContain(e.level);
			if (game !== "telephone") expect(e.item).toEqual(expect.any(String));
		}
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

const person = (id: string, canton: GamePlayer["canton"], locale: GamePlayer["locale"] = "de"): GamePlayer => ({
	id,
	name: id,
	canton,
	locale,
	languages: defaultLanguages(canton, locale),
	share: true,
	connected: true,
});

describe("round levels", () => {
	it("mixed opens easy and ends hard", () => {
		expect(roundLevels("mixed", 4)).toEqual(["easy", "medium", "medium", "hard"]);
		expect(roundLevels("mixed", 3)).toEqual(["easy", "medium", "hard"]);
		expect(roundLevels("easy", 3)).toEqual(["easy", "easy", "easy"]);
		expect(roundLevels("expert", 3)).toEqual(["medium", "hard", "hard"]);
	});
});

describe("room coverage", () => {
	const playable = EXPRESSIONS.filter((e) => e.confidence === "high" && e.category !== "number");
	const mixed = roundLevels("mixed", 4);

	it("a Zurich room never gets Romansh words it cannot guess", () => {
		const room = [person("a", "ZH"), person("b", "ZH"), person("c", "AG")];
		for (let seed = 1; seed <= 200; seed++) {
			const words = fairExpressions(playable, room, mixed, mulberry32(seed));
			expect(words).toHaveLength(4);
			expect(new Set(words).size).toBe(4);
			expect(words.filter((w) => w.language === "rm" && w.tier > 0)).toEqual([]);
			expect(words.every((w) => room.some((p) => canKnow(p, w)))).toBe(true);
		}
	});

	it("a person from Graubünden anchors Romansh words", () => {
		const room = [person("a", "ZH"), person("b", "GR")];
		const rm = playable.filter((w) => w.language === "rm" && w.tier === 3);
		expect(rm.length).toBeGreaterThan(0);
		expect(rm.every((w) => canKnow(room[1] as GamePlayer, w))).toBe(true);
		expect(rm.some((w) => canKnow(room[0] as GamePlayer, w))).toBe(false);
	});

	it("the languages a player chose count, not the guess from their canton", () => {
		const italian = { ...person("a", "ZH"), languages: ["it" as const] };
		const word = playable.find((w) => w.language === "it" && w.tier === 1);
		expect(word && canKnow(italian, word)).toBe(true);
		expect(canKnow(person("b", "ZH"), word as (typeof playable)[number])).toBe(false);
	});

	it("follows the levels: easy words first, rare words last", () => {
		const room = [person("a", "GR"), person("b", "ZH"), person("c", "VD", "fr")];
		for (let seed = 1; seed <= 100; seed++) {
			const words = fairExpressions(playable, room, mixed, mulberry32(seed));
			expect(words[0]?.tier).toBeLessThanOrEqual(1);
			expect(words[3]?.tier).toBeGreaterThanOrEqual(2);
		}
	});

	it("still fills a room that tells us nothing, with words anyone can guess", () => {
		const unknown = [person("a", null, "en"), person("b", null, "en")];
		const words = fairExpressions(playable, unknown, mixed, mulberry32(3));
		expect(words).toHaveLength(4);
		expect(words.every((w) => w.tier === 0)).toBe(true);
	});
});

describe("impostor personas", () => {
	const room = [person("ge", "GE", "fr"), person("zh", "ZH"), person("nobody", null, "it"), person("en", null, "en")];

	it("Apertus poses as a different player each round", () => {
		const personas = personasFor(room, 4, mulberry32(5));
		expect(new Set(personas.map((p) => p.player)).size).toBe(4);
	});

	it("takes the canton of a player, or a canton that speaks their language", () => {
		const byPlayer = Object.fromEntries(personasFor(room, 4, mulberry32(5)).map((p) => [p.player, p.place]));
		expect(byPlayer.ge).toMatchObject({ canton: "GE", language: "fr" });
		expect(byPlayer.zh).toMatchObject({ canton: "ZH", language: "gsw" });
		expect(byPlayer.nobody).toMatchObject({ canton: "TI", language: "it" });
		expect(byPlayer.en?.canton).toBeTruthy();
	});
});

describe("clichés and situations by level", () => {
	const mixed = roundLevels("mixed", 4);

	it("start with what anyone can answer, then go home", () => {
		const room = [person("a", "VD", "fr"), person("b", null)];
		for (let seed = 1; seed <= 50; seed++) {
			const order = clichesFor(CLICHES, room, mixed, mulberry32(seed));
			expect(new Set(order).size).toBe(4);
			expect(order[0]?.outsider).toBe(true);
			expect(order.slice(1).every((c) => c.canton === "VD" || c.outsider)).toBe(true);
		}
	});

	it("a player without a canton does not make every general cliché a home one", () => {
		const order = clichesFor(CLICHES, [person("a", null)], roundLevels("expert", 4), mulberry32(1));
		expect(order.every((c) => c.outsider)).toBe(true);
	});

	it("situations open with everyday ones", () => {
		for (let seed = 1; seed <= 50; seed++) {
			const situations = situationsFor(SITUATIONS, mixed, mulberry32(seed));
			expect(new Set(situations).size).toBe(4);
			expect(["bureaucracy", "humour"]).not.toContain(situations[0]?.topic);
			expect(["bureaucracy", "humour"]).toContain(situations[3]?.topic);
		}
	});
});
