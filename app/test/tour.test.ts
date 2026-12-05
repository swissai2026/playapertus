import { describe, expect, it } from "vitest";
import { BOT_CANTONS } from "../scripts/autoplay";
import type { Apertus } from "../src/server/apertus";
import { createFakeApertus } from "../src/server/apertus-fake";
import { EXPRESSIONS, TRAPS } from "../src/server/content";
import { type EvidenceDraft, type GamePlayer, mulberry32 } from "../src/server/engine";
import { GAME_SERVERS } from "../src/server/games";
import { canTell } from "../src/server/games/coverage";
import { trapRounds, verdictPoints } from "../src/server/games/tour";
import { GameRunner } from "../src/server/runner";
import { GAMES } from "../src/shared/games";
import type { TourView, Verdict } from "../src/shared/games/tour";
import { defaultLanguages } from "../src/shared/languages";
import { type Level, roundLevels } from "../src/shared/levels";
import { startProblem } from "../src/shared/protocol";

const working = createFakeApertus();

/** The fake Apertus, with its own check of the explanation answering `verdict`. */
function checking(verdict: string): Apertus {
	return {
		...working,
		chat: (messages, options) =>
			options.purpose === "tour.judge"
				? Promise.resolve({ ...fakeResult, text: `{"verdict": "${verdict}"}` })
				: working.chat(messages, options),
	};
}
const fakeResult = {
	text: "",
	model: "fake",
	usage: { promptTokens: 0, completionTokens: 0, reasoningTokens: 0, cachedTokens: 0 },
	latencyMs: 1,
	tokens: [],
};

const broken = {
	model: "fake",
	chat: async () => Promise.reject(new Error("gateway down")),
	complete: async () => Promise.reject(new Error("gateway down")),
} as unknown as Apertus;

const person = (
	id: string,
	canton: GamePlayer["canton"],
	locale: GamePlayer["locale"],
	languages?: GamePlayer["languages"],
): GamePlayer => ({
	id,
	name: id,
	canton,
	locale,
	languages: languages ?? defaultLanguages(canton, locale),
	share: true,
	connected: true,
});

const table: GamePlayer[] = ["p0", "p1", "p2", "p3"].map((id, i) =>
	person(id, BOT_CANTONS[i] ?? null, (["fr", "de", "it", "en"] as const)[i] ?? "en"),
);

interface Played {
	runner: GameRunner;
	evidence: EvidenceDraft[];
	/** Per round: was it a trap, and what each player scored on it. */
	rounds: { trap: boolean; points: Record<string, number>; view: Extract<TourView, { phase: "reveal" }> }[];
}

/** Play a whole game where each player answers with `verdictOf`, and look at every reveal. */
async function playTour(
	apertus: Apertus,
	verdictOf: (id: string, round: number) => Verdict,
	players = table,
	level?: Level,
): Promise<Played> {
	const jobs: [number, () => Promise<unknown>][] = [];
	const evidence: EvidenceDraft[] = [];
	const runner = new GameRunner("tour-test", "tour", GAME_SERVERS.tour, apertus, {
		record: () => {},
		run: (job, work) => jobs.push([job, work]),
		emit: (_id, draft) => evidence.push(draft),
		amend: () => {},
	});
	const rounds: Played["rounds"] = [];
	let now = 0;
	runner.start(players, now, 42, level);
	const seen = new Set<number>();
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
		const view = runner.view(null, now) as TourView;
		if (view.phase === "reveal" && !seen.has(runner.round)) {
			seen.add(runner.round);
			rounds.push({ trap: view.trap, points: view.points, view });
		}
		let acted = false;
		for (const p of players) {
			const mine = runner.view(p.id, now) as TourView;
			if (mine.phase === "verdict" && mine.mine === null) {
				runner.act(p.id, { type: "verdict", verdict: verdictOf(p.id, runner.round) }, now);
				acted = true;
			}
		}
		if (!acted && jobs.length === 0) runner.timeout(now);
	}
	return { runner, evidence, rounds };
}

describe("tour rules", () => {
	it("has a table size and about six rounds", () => {
		expect(GAMES.tour.rounds).toBe(6);
		expect(startProblem("tour", [{ canton: null }])).toBe("not-enough-players");
		expect(startProblem("tour", [{ canton: null }, { canton: null }])).toBeNull();
		expect(
			startProblem(
				"tour",
				Array.from({ length: 13 }, () => ({ canton: null })),
			),
		).toBe("too-many-players");
		expect(
			startProblem(
				"bluff",
				Array.from({ length: 30 }, () => ({ canton: null })),
			),
		).toBeNull();
	});

	it("plans one or two traps, about a quarter of the rounds, never first and never in a row", () => {
		let total = 0;
		for (let seed = 1; seed <= 300; seed++) {
			const traps = trapRounds(6, mulberry32(seed));
			expect(traps.length).toBeGreaterThanOrEqual(1);
			expect(traps.length).toBeLessThanOrEqual(2);
			expect(Math.min(...traps)).toBeGreaterThanOrEqual(1);
			expect(Math.max(...traps)).toBeLessThanOrEqual(5);
			if (traps.length === 2) expect(Math.abs((traps[0] as number) - (traps[1] as number))).toBeGreaterThan(1);
			total += traps.length;
		}
		expect(total / 300 / 6).toBeGreaterThan(0.2);
		expect(total / 300 / 6).toBeLessThan(0.3);
	});

	it("pays for judgement: spotting beats agreeing beats not knowing, and nothing is negative", () => {
		expect(verdictPoints("wrong", "wrong")).toBeGreaterThan(verdictPoints("ok", "right"));
		expect(verdictPoints("ok", "right")).toBeGreaterThan(verdictPoints("unsure", "right"));
		expect(verdictPoints("unsure", "wrong")).toBe(verdictPoints("unsure", "right"));
		expect(verdictPoints("ok", "wrong")).toBe(0);
		expect(verdictPoints("wrong", "right")).toBe(0);
		expect(verdictPoints("ok", "partly")).toBe(verdictPoints("wrong", "partly"));
		for (const v of ["ok", "wrong", "unsure"] as const)
			for (const t of ["right", "wrong", "partly"] as const) expect(verdictPoints(v, t)).toBeGreaterThanOrEqual(0);
	});
});

describe("tour game", () => {
	it("plays six rounds with one or two traps, and every card looks the same until the reveal", async () => {
		const { runner, rounds, evidence } = await playTour(working, () => "ok");
		expect(runner.finished).toBe(true);
		expect(rounds).toHaveLength(6);
		const traps = rounds.filter((r) => r.trap);
		expect(traps.length).toBeGreaterThanOrEqual(1);
		expect(traps.length).toBeLessThanOrEqual(2);
		expect(rounds[0]?.trap).toBe(false);
		expect(evidence).toHaveLength(6);
		for (const r of rounds) {
			expect(Object.keys(r.view.card)).toEqual(["title"]);
			expect(r.view.text.length).toBeGreaterThan(0);
		}
	});

	it("agreeing with every card scores on real explanations and nothing on traps", async () => {
		const { rounds, runner } = await playTour(checking("match"), () => "ok");
		for (const r of rounds) for (const id of ["p0", "p1", "p2", "p3"]) expect(r.points[id]).toBe(r.trap ? 0 : 100);
		expect(runner.scores.p0).toBe(100 * rounds.filter((r) => !r.trap).length);
		expect(runner.apertusScore).toBe(100 * rounds.filter((r) => !r.trap).length);
	});

	it("turning down every card catches traps and Apertus's mistakes, and Apertus scores nothing", async () => {
		const { rounds, runner, evidence } = await playTour(checking("wrong"), () => "wrong");
		for (const r of rounds) expect(r.points.p0).toBe(150);
		expect(runner.apertusScore).toBe(0);
		const real = evidence.filter((e) => !(e.detail as { trap: boolean }).trap);
		expect(real.length).toBeGreaterThan(0);
		for (const e of real) {
			expect(e.outcome).toBe("wrong");
			expect(e.score).toBe(0);
		}
	});

	it("No idea is safe and worth the least", async () => {
		const { rounds } = await playTour(working, () => "unsure");
		for (const r of rounds) expect(r.points.p1).toBe(20);
	});

	it("an explanation that is only partly right pays for any firm verdict", async () => {
		const { rounds } = await playTour(checking("partly"), (id) => (id === "p0" ? "ok" : "wrong"));
		for (const r of rounds.filter((r) => !r.trap)) {
			expect(r.points.p0).toBe(50);
			expect(r.points.p1).toBe(50);
		}
	});

	it("records trap rounds as traps, which say nothing about Apertus", async () => {
		const { evidence, rounds } = await playTour(working, () => "wrong");
		const traps = evidence.filter((e) => (e.detail as { trap: boolean }).trap);
		expect(traps).toHaveLength(rounds.filter((r) => r.trap).length);
		for (const e of traps) {
			expect(e.outcome).toBe("close");
			expect(e.reason).toBe("none");
			expect(TRAPS.map((t) => t.id)).toContain(e.item);
			expect((e.detail as { auto: unknown }).auto).toBeNull();
			expect(e.contributions.every((c) => c.correct === true)).toBe(true);
		}
		for (const e of evidence.filter((e) => !(e.detail as { trap: boolean }).trap)) {
			expect(EXPRESSIONS.map((x) => x.id)).toContain(e.item);
			expect(e.modelOutput.length).toBeGreaterThan(0);
		}
	});

	it("tags every round with its level, easy to hard", async () => {
		for (const level of ["easy", "mixed", "expert"] as const) {
			const { evidence } = await playTour(working, () => "ok", table, level);
			expect(evidence.map((e) => e.level)).toEqual(roundLevels(level, 6));
		}
	});

	it("weighs a Not quite from someone who speaks the language above the rest of the room", async () => {
		const room = [
			person("local", "VD", "fr", ["fr"]),
			person("a", null, "en", ["en"]),
			person("b", null, "en", ["en"]),
			person("c", null, "en", ["en"]),
		];
		const { evidence } = await playTour(checking("match"), (id) => (id === "local" ? "wrong" : "ok"), room, "expert");
		const withLocal = evidence.filter((e) => !(e.detail as { trap: boolean }).trap && (e.detail as { inScope: number }).inScope === 1);
		expect(withLocal.length).toBeGreaterThan(0);
		for (const e of withLocal) {
			expect(e.outcome).toBe("wrong");
			expect(e.score).toBe(0);
		}
	});

	it("still finishes when Apertus is down, and then only the traps are played", async () => {
		const { runner, evidence } = await playTour(broken, () => "ok");
		expect(runner.finished).toBe(true);
		for (const e of evidence) expect((e.detail as { trap: boolean }).trap).toBe(true);
	});

	it("a trap is never about a word that is a real card in the same game", async () => {
		for (const seed of [1, 2, 3, 4, 5, 6]) {
			const jobs: [number, () => Promise<unknown>][] = [];
			const runner = new GameRunner(`t${seed}`, "tour", GAME_SERVERS.tour, working, {
				record: () => {},
				run: (job, work) => jobs.push([job, work]),
				emit: () => {},
				amend: () => {},
			});
			runner.start(table, 0, seed);
			const items = (runner.state as { items: { id: string; term?: string; title?: { en: string } }[] }).items;
			const words = new Set(items.filter((i) => i.term).map((i) => (i.term ?? "").toLowerCase()));
			for (const t of items.filter((i) => i.title)) expect(words.has((t.title?.en ?? "").toLowerCase())).toBe(false);
		}
	});
});

describe("trap difficulty", () => {
	it("an obvious trap is for anyone, a language trap needs that language", () => {
		const newcomer = { canton: null, languages: ["en"] } as const;
		const local = { canton: "VD", languages: ["fr", "de"] } as const;
		expect(canTell(newcomer, { language: null, tier: 0 })).toBe(true);
		expect(canTell(newcomer, { language: "fr", tier: 1 })).toBe(false);
		expect(canTell(local, { language: "fr", tier: 1 })).toBe(true);
		expect(canTell(newcomer, { language: null, tier: 2 })).toBe(false);
		expect(canTell(local, { language: null, tier: 2 })).toBe(true);
	});
});
