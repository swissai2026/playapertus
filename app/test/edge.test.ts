import { describe, expect, it } from "vitest";
import { createFakeApertus } from "../src/server/apertus-fake";
import type { GamePlayer } from "../src/server/engine";
import { GAME_SERVERS } from "../src/server/games";
import { GameRunner } from "../src/server/runner";
import type { GameId } from "../src/shared/games";
import { skipToken, startProblem } from "../src/shared/protocol";

const roster = (n: number, away: string[] = []): GamePlayer[] =>
	Array.from({ length: n }, (_, i) => ({
		id: `p${i}`,
		name: `P${i}`,
		canton: (["ZH", "VD", "TI", "BE"] as const)[i % 4] ?? null,
		locale: "en",
		share: true,
		connected: !away.includes(`p${i}`),
	}));

function room(game: GameId, players: GamePlayer[]) {
	const jobs: number[] = [];
	const runner = new GameRunner(`edge-${game}`, game, GAME_SERVERS[game], createFakeApertus(), {
		record: () => {},
		run: (job) => jobs.push(job),
		emit: () => {},
		amend: () => {},
	});
	runner.start(players, 0, 42);
	return { runner, jobs };
}

type View = Record<string, unknown> & { phase: string };
const viewOf = (runner: GameRunner, id: string | null = null) => runner.view(id, 1) as View;

describe("a round whose clock ran out while Apertus was still thinking", () => {
	it("impostor moves on when Apertus answers", () => {
		const { runner, jobs } = room("impostor", roster(2));
		runner.act("p0", { type: "write", text: "grüezi mitenand" }, 1);
		runner.timeout(2);
		expect(runner.phase).toBe("waiting");
		runner.settle(jobs[0] as number, true, { text: "hoi zäme" }, 3);
		expect(runner.phase).toBe("vote");
	});

	it("cliche reveals when Apertus answers", () => {
		const { runner, jobs } = room("cliche", roster(2));
		runner.act("p0", { type: "write", text: "cheese" }, 1);
		runner.timeout(2);
		expect(runner.phase).toBe("waiting");
		runner.settle(jobs[0] as number, false, "down", 3);
		expect(runner.phase).toBe("reveal");
	});

	it("cliche reveals when someone joins while it waits for Apertus", () => {
		const { runner, jobs } = room("cliche", roster(2));
		runner.act("p0", { type: "write", text: "cheese" }, 1);
		runner.act("p1", { type: "write", text: "cheese" }, 1);
		runner.roster(roster(3), 2);
		runner.settle(jobs[0] as number, false, "down", 3);
		expect(runner.phase).toBe("reveal");
	});
});

describe("wherefrom", () => {
	it("reveals even if a player joined after everyone had guessed", () => {
		const { runner, jobs } = room("wherefrom", roster(3));
		const subject = viewOf(runner).subject as string;
		runner.act(subject, { type: "write", text: "hoi" }, 1);
		for (const p of roster(3).filter((p) => p.id !== subject)) runner.act(p.id, { type: "guess", canton: "ZH" }, 2);
		expect(runner.deadline).toBeNull();
		runner.roster(roster(4), 3);
		runner.settle(jobs[0] as number, false, "down", 4);
		expect(runner.phase).toBe("reveal");
	});

	it("does not wait out a round for a subject who is gone", () => {
		const { runner, jobs } = room("wherefrom", roster(3));
		const order: string[] = [];
		const late = (viewOf(runner).subject as string) === "p2" ? "p1" : "p2";
		const away = roster(3, [late]);
		runner.roster(away, 1);
		for (let t = 2; t < 40 && !runner.finished; t++) {
			const view = viewOf(runner);
			if (view.phase === "write") {
				order.push(view.subject as string);
				runner.act(view.subject as string, { type: "write", text: "hoi" }, t);
			} else if (view.phase === "guess") {
				for (const p of away.filter((p) => p.connected && p.id !== view.subject)) runner.act(p.id, { type: "guess", canton: "ZH" }, t);
				for (const job of jobs.splice(0)) runner.settle(job, false, "down", t);
			} else runner.timeout(t);
		}
		expect(order).not.toContain(late);
		expect(runner.finished).toBe(true);
	});
});

describe("who may act", () => {
	it("ignores actions from someone who is not in the room", () => {
		const { runner } = room("impostor", roster(2));
		runner.act("ghost", { type: "write", text: "boo" }, 1);
		expect(viewOf(runner).done).toEqual([]);
	});

	it("ignores a vote for an option that does not exist", () => {
		const { runner } = room("bluff", roster(3));
		for (const p of roster(3)) runner.act(p.id, { type: "write", text: `fake ${p.id}` }, 1);
		expect(runner.phase).toBe("vote");
		runner.act("p0", { type: "vote", option: "toString" }, 2);
		expect(viewOf(runner, "p0")).toMatchObject({ mine: null, done: [] });
	});

	it("ignores a match for an option that does not exist", () => {
		const { runner, jobs } = room("telephone", roster(3));
		for (const p of roster(3)) runner.act(p.id, { type: "write", text: `a sentence by ${p.id}` }, 1);
		const trip = { language: "de", route: ["de", "fr", "en"], chain: ["a", "b", "c"] };
		for (const job of jobs) runner.settle(job, true, trip, 2);
		expect(runner.phase).toBe("match");
		const author = viewOf(runner).author as string;
		const voter = roster(3).find((p) => p.id !== author)?.id as string;
		runner.act(voter, { type: "match", option: "toString" }, 3);
		expect(viewOf(runner, voter)).toMatchObject({ mine: null, done: [] });
	});
});

describe("telephone when nobody is left to match", () => {
	function atMatch() {
		const { runner, jobs } = room("telephone", roster(2));
		for (const p of roster(2)) runner.act(p.id, { type: "write", text: `a sentence by ${p.id}` }, 1);
		const trip = { language: "de", route: ["de", "fr", "en"], chain: ["a", "b", "c"] };
		for (const job of jobs) runner.settle(job, true, trip, 2);
		return runner;
	}

	it("skips the round when the only player here wrote it", () => {
		const runner = atMatch();
		const author = viewOf(runner).author as string;
		const other = author === "p0" ? "p1" : "p0";
		runner.roster(roster(2, [other]), 3);
		const view = viewOf(runner, author);
		expect(runner.finished || (view.phase === "match" && view.author !== author)).toBe(true);
	});
});

describe("a player who comes back during the writing phase", () => {
	it.each(["bluff", "telephone"] as const)("%s lets them write", (game) => {
		const { runner } = room(game, roster(3, ["p2"]));
		expect(viewOf(runner).writers).toEqual(["p0", "p1"]);
		runner.roster(roster(3), 1);
		expect(viewOf(runner).writers).toContain("p2");
		runner.act("p2", { type: "write", text: "back again" }, 2);
		expect(viewOf(runner).done).toContain("p2");
	});
});

describe("impostor when a player comes back", () => {
	it("a stranger to the place votes and does not write", () => {
		const { runner } = room("impostor", roster(3, ["p2"]));
		expect(viewOf(runner).writers).toEqual(["p0", "p1"]);
		runner.roster(roster(3), 1);
		expect(viewOf(runner).writers).toEqual(["p0", "p1"]);
		runner.act("p2", { type: "write", text: "back again" }, 2);
		expect(viewOf(runner).done).not.toContain("p2");
	});
});

describe("starting a game", () => {
	it("refuses wherefrom when nobody has a canton", () => {
		expect(startProblem("wherefrom", [{ canton: null }])).toBe("needs-canton");
		expect(startProblem("wherefrom", [{ canton: null }, { canton: "VD" }])).toBeNull();
	});

	it("refuses a game without enough players first", () => {
		expect(startProblem("bluff", [{ canton: "ZH" }])).toBe("not-enough-players");
		expect(startProblem("wherefrom", [])).toBe("not-enough-players");
	});

	it("names a phase by round and phase, so a later one differs", () => {
		expect(skipToken(1, "vote")).not.toBe(skipToken(1, "reveal"));
		expect(skipToken(1, "reveal")).not.toBe(skipToken(2, "reveal"));
	});
});
