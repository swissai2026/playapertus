import { describe, expect, it } from "vitest";
import { z } from "zod";
import type { Apertus } from "../src/server/apertus";
import type { GamePlayer, GameServer } from "../src/server/engine";
import { type GameEvent, GameRunner } from "../src/server/runner";

interface State {
	rolls: number[];
	answers: Record<string, string>;
	bot: string | null;
	done: boolean;
}

/** A tiny game that uses every engine feature: randomness, deadlines, async jobs, scoring. */
const dice: GameServer<State, { say: string }> = {
	id: "impostor",
	actions: z.object({ say: z.string() }),
	start(ctx) {
		ctx.deadline(10_000);
		ctx.spawn(
			async () => "beep",
			(s, r) => ({ ...s, bot: r }),
			(s) => ({ ...s, bot: "failed" }),
		);
		return { rolls: [ctx.random(), ctx.random()], answers: {}, bot: null, done: false };
	},
	act(s, player, action, ctx) {
		ctx.award(player, Math.floor(ctx.random() * 100));
		return { ...s, answers: { ...s.answers, [player]: action.say }, rolls: [...s.rolls, ctx.random()] };
	},
	timeout: (s) => ({ ...s, done: true }),
	round: () => 1,
	phase: (s) => (s.done ? "done" : "play"),
	finished: (s) => s.done,
	view: (s) => s,
};

const apertus = { model: "test", chat: async () => Promise.reject(new Error("unused")) } as unknown as Apertus;
const players: GamePlayer[] = [
	{ id: "a", name: "A", canton: "VD", locale: "fr", languages: ["fr"], share: false, connected: true },
	{ id: "b", name: "B", canton: "ZH", locale: "de", languages: ["gsw", "de"], share: true, connected: true },
];

function live() {
	const jobs: [number, () => Promise<unknown>][] = [];
	const emitted: unknown[] = [];
	const runner = new GameRunner("g1", "impostor", dice, apertus, {
		record: () => {},
		run: (job, work) => jobs.push([job, work]),
		emit: (_id, d) => emitted.push(d),
		amend: () => {},
	});
	return { runner, jobs, emitted };
}

describe("GameRunner", () => {
	it("replays a log into the identical game state, scores and deadline", async () => {
		const { runner, jobs } = live();
		runner.start(players, 1000, 42);
		runner.act("a", { say: "salut" }, 2000);
		const [job, work] = jobs[0] as [number, () => Promise<unknown>];
		runner.settle(job, true, await work(), 2500);
		runner.act("b", { say: "hoi" }, 3000);

		const replayed = GameRunner.replay(
			"g1",
			"impostor",
			dice,
			apertus,
			{ record: () => {}, run: () => {}, emit: () => {}, amend: () => {} },
			runner.log,
		);
		expect(replayed.state).toEqual(runner.state);
		expect(replayed.scores).toEqual(runner.scores);
		expect(replayed.deadline).toBe(runner.deadline);
	});

	it("does not re-run side effects while replaying, and resumes unsettled jobs", () => {
		const { runner } = live();
		runner.start(players, 1000, 7);
		const runs: number[] = [];
		const replayed = GameRunner.replay(
			"g1",
			"impostor",
			dice,
			apertus,
			{ record: () => {}, run: (job) => runs.push(job), emit: () => {}, amend: () => {} },
			runner.log,
		);
		expect(runs).toEqual([]);
		replayed.resumePending();
		expect(runs).toEqual([1]);
	});

	it("ignores results for jobs it does not know", () => {
		const { runner } = live();
		runner.start(players, 1000, 7);
		runner.settle(99, true, "late");
		expect(runner.log.map((e: GameEvent) => e.k)).toEqual(["start"]);
	});

	it("gives different games for different seeds", () => {
		const a = live().runner;
		const b = live().runner;
		a.start(players, 0, 1);
		b.start(players, 0, 2);
		expect((a.state as State).rolls).not.toEqual((b.state as State).rolls);
	});
});
