import { describe, expect, it } from "vitest";
import {
	beatsLeft,
	beatToDeadline,
	moodFor,
	nextBoundary,
	nextMoodChange,
	REVEAL_HOLD_MS,
	TENSION_RISE,
	tensionTempo,
	tensionWindow,
	tickEvery,
	timeLeft,
} from "../src/client/sound/schedule";
import { BOARD_PHASE } from "../src/shared/protocol";

const question = { kind: "game", phase: "question", duration: 30_000 } as const;
const reveal = { kind: "game", phase: "reveal", duration: null } as const;

describe("music schedule", () => {
	it("corrects a deadline by the clock skew", () => {
		expect(timeLeft(null, 0, 0)).toBeNull();
		expect(timeLeft(10_000, 4_000, 1_000)).toBe(5_000);
		expect(timeLeft(10_000, 20_000, 0)).toBe(0);
	});

	it("keeps tension to half of a short phase", () => {
		expect(tensionWindow(30_000)).toBe(10_000);
		expect(tensionWindow(8_000)).toBe(4_000);
		expect(tensionWindow(null)).toBe(10_000);
	});

	it("picks a mood for each moment", () => {
		expect(moodFor({ kind: "lobby" }, null, 0)).toBe("lobby");
		expect(moodFor({ kind: "intro" }, null, 0)).toBe("lobby");
		expect(moodFor({ kind: "podium" }, null, 0)).toBe("podium");
		expect(moodFor(question, 20_000, 0)).toBe("question");
		expect(moodFor(question, 10_000, 0)).toBe("tension");
		expect(moodFor(question, 0, 0)).toBe("question");
		expect(moodFor(question, null, 0)).toBe("question");
		expect(moodFor(reveal, null, 0)).toBe("reveal");
		expect(moodFor(reveal, null, REVEAL_HOLD_MS)).toBe("scoreboard");
		expect(moodFor({ kind: "game", phase: BOARD_PHASE, duration: 5_500 }, 2_000, 0)).toBe("scoreboard");
	});

	it("says when the mood may change next", () => {
		expect(nextMoodChange({ kind: "lobby" }, null, 0)).toBeNull();
		expect(nextMoodChange(question, 25_000, 0)).toBe(15_000);
		expect(nextMoodChange(question, 5_000, 0)).toBeNull();
		expect(nextMoodChange(reveal, null, 1_000)).toBe(REVEAL_HOLD_MS - 1_000);
		expect(nextMoodChange(reveal, null, REVEAL_HOLD_MS)).toBeNull();
	});

	it("finds the next beat or bar", () => {
		expect(nextBoundary(0, 4)).toBe(0);
		expect(nextBoundary(1, 4)).toBe(4);
		expect(nextBoundary(17, 16)).toBe(32);
	});

	it("speeds up as the deadline nears", () => {
		expect(tensionTempo(10, 10)).toBe(1);
		expect(tensionTempo(0, 10)).toBeCloseTo(1 + TENSION_RISE);
		expect(tensionTempo(5, 10)).toBeGreaterThan(tensionTempo(8, 10));
		expect(tensionTempo(-3, 10)).toBeCloseTo(1 + TENSION_RISE);
	});

	it("ticks faster in the last seconds", () => {
		expect(tickEvery(8)).toBe(4);
		expect(tickEvery(4)).toBe(2);
		expect(tickEvery(1)).toBe(1);
	});

	it("ends a whole number of beats on the deadline, each shorter than the last", () => {
		for (const base of [0.4, 0.625, 0.83]) {
			let left = 17.3;
			const window = 10;
			let previous = Number.POSITIVE_INFINITY;
			let first = 0;
			while (left > base * 0.5) {
				const beat = beatToDeadline(left, base, window);
				if (left <= window) {
					expect(beat).toBeLessThanOrEqual(previous + 1e-9);
					first ||= beat;
				}
				previous = beat;
				left -= beat;
			}
			expect(previous).toBeLessThan(first * 0.9);
			expect(Math.abs(left)).toBeLessThan(0.02);
		}
	});

	it("counts beats", () => {
		expect(beatsLeft(0, 0.5, 10)).toBe(0);
		expect(beatsLeft(20, 0.5, 10)).toBeGreaterThan(40);
		expect(beatToDeadline(0, 0.5, 10)).toBeCloseTo(0.5 / (1 + TENSION_RISE));
	});
});
