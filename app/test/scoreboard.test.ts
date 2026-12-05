import { describe, expect, it } from "vitest";
import { z } from "zod";
import { callouts, entries, finals, neighbours, steps } from "../src/client/games/ranking";
import type { Apertus } from "../src/server/apertus";
import type { GamePlayer, GameServer } from "../src/server/engine";
import { GameRunner } from "../src/server/runner";
import { BOARD_PHASE, type PlayerView } from "../src/shared/protocol";

interface State {
	round: number;
	phase: "play" | "reveal" | "done";
}

/** Three rounds of play then reveal; each round, whoever acted scores what they said, and Apertus 10. */
const rounds: GameServer<State, { points: number }> = {
	id: "impostor",
	actions: z.object({ points: z.number() }),
	start: (ctx) => {
		ctx.deadline(1000);
		return { round: 1, phase: "play" };
	},
	act(s, player, action, ctx) {
		ctx.award(player, action.points);
		if (action.points >= 100) ctx.versus(player, "caught");
		return s;
	},
	timeout(s, ctx) {
		if (s.phase === "play") {
			ctx.awardApertus(10);
			ctx.deadline(1000);
			return { ...s, phase: "reveal" };
		}
		if (s.round === 3) return { ...s, phase: "done" };
		ctx.deadline(1000);
		return { round: s.round + 1, phase: "play" };
	},
	round: (s) => s.round,
	rounds: () => 3,
	phase: (s) => s.phase,
	finished: (s) => s.phase === "done",
	view: (s) => s,
};

const apertus = { model: "test" } as unknown as Apertus;
const players: GamePlayer[] = ["a", "b"].map((id) => ({
	id,
	name: id.toUpperCase(),
	canton: null,
	locale: "en",
	languages: ["en"],
	share: false,
	connected: true,
}));

function runner() {
	const r = new GameRunner("g", "impostor", rounds, apertus, { record: () => {}, run: () => {}, emit: () => {}, amend: () => {} });
	r.start(players, 0, 1);
	return r;
}

/** Plays a round: the given points, then the reveal. */
function play(r: GameRunner, points: Record<string, number>) {
	for (const [id, n] of Object.entries(points)) r.act(id, { points: n });
	r.timeout();
}

describe("the scoreboard phase", () => {
	it("follows a reveal that scored, and the reveal holds the new points back until then", () => {
		const r = runner();
		play(r, { a: 100, b: 20 });
		expect(r.phase).toBe("reveal");
		expect(r.standing).toEqual({});
		r.timeout();
		expect(r.phase).toBe(BOARD_PHASE);
		expect(r.standing).toEqual({ a: 100, b: 20 });
		expect(r.board()).toEqual({ gains: { a: 100, b: 20 }, apertus: { score: 10, gain: 10 } });
		expect(r.deadline).not.toBeNull();
		r.timeout();
		expect(r.phase).toBe("play");
		expect(r.round).toBe(2);
		expect(r.board()).toBeNull();
	});

	it("is left out after the last round, where the podium reveals the points", () => {
		const r = runner();
		for (let i = 0; i < 3; i++) {
			play(r, { a: 50 });
			r.timeout();
			if (r.phase === BOARD_PHASE) r.timeout();
		}
		expect(r.finished).toBe(true);
		expect(r.results).toHaveLength(3);
	});

	it("counts good rounds in a row: at least half of the round's best", () => {
		const r = runner();
		play(r, { a: 100, b: 60 });
		r.timeout();
		expect([r.streak("a"), r.streak("b")]).toEqual([1, 1]);
		r.timeout();
		play(r, { a: 100, b: 40 });
		r.timeout();
		expect([r.streak("a"), r.streak("b")]).toEqual([2, 0]);
	});

	it("survives a replay, and gives each player an end card", () => {
		const r = runner();
		play(r, { a: 100, b: 30 });
		r.timeout();
		r.timeout();
		play(r, { a: 20, b: 120 });
		r.timeout();
		const again = GameRunner.replay(
			"g",
			"impostor",
			rounds,
			apertus,
			{ record: () => {}, run: () => {}, emit: () => {}, amend: () => {} },
			r.log,
		);
		expect(again.phase).toBe(BOARD_PHASE);
		expect(again.board()).toEqual(r.board());
		expect(again.card("b")).toEqual({ best: 120, bestRound: 2, caught: 1, fooled: 0 });
		expect(again.card("a")).toEqual({ best: 100, bestRound: 1, caught: 1, fooled: 0 });
	});
});

const view = (id: string, score: number, streak = 0): PlayerView => ({
	id,
	name: id,
	canton: null,
	connected: true,
	host: false,
	score,
	streak,
});

describe("ranking", () => {
	it("places rows before and after the round, and calls out who passed whom", () => {
		const rows = entries([view("Ana", 100), view("Heidi", 150)], { gains: { Heidi: 80 }, apertus: { score: 90, gain: 0 } }, "Apertus");
		expect(rows.map((r) => [r.id, r.was, r.place])).toEqual([
			["Heidi", 3, 1],
			["Ana", 1, 2],
			["apertus", 2, 3],
		]);
		expect(callouts(rows)[0]).toEqual({ kind: "lead", id: "Heidi" });
		expect(neighbours(rows, "Ana")).toMatchObject({ above: { id: "Heidi" }, below: { id: "apertus" } });
	});

	it("prefers passing Apertus, and calls a streak about someone else", () => {
		const rows = entries(
			[view("Ana", 300, 4), view("Lea", 120), view("Reto", 130)],
			{ gains: { Lea: 70, Reto: 0 }, apertus: { score: 110, gain: 0 } },
			"Apertus",
		);
		expect(callouts(rows)).toEqual([
			{ kind: "pass", id: "Lea", other: "apertus" },
			{ kind: "streak", id: "Ana", n: 4 },
		]);
	});

	it("shares places on ties, and leaves a step empty when a tie takes it", () => {
		const rows = finals(
			[
				{ id: "a", name: "A", score: 200 },
				{ id: "b", name: "B", score: 200 },
				{ id: "c", name: "C", score: 50 },
			],
			120,
			"Apertus",
		);
		expect(rows.map((r) => [r.id, r.place, r.tied])).toEqual([
			["a", 1, true],
			["b", 1, true],
			["apertus", 3, false],
			["c", 4, false],
		]);
		expect(steps(rows).map((s) => [s.place, s.rows.map((r) => r.id)])).toEqual([
			[1, ["a", "b"]],
			[2, []],
			[3, ["apertus"]],
		]);
	});
});
