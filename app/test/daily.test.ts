import { describe, expect, it } from "vitest";
import { addDays, dayKey, kindOf, lineUp, msUntilNextDay, pickDaily, streakOf, weekOf } from "../src/shared/daily";

describe("daily pick", () => {
	const ids = ["e5", "e1", "e9", "e3", "e7"];

	it("is the same for the same day whatever the candidate order", () => {
		expect(pickDaily("2026-12-05", ids)).toBe(pickDaily("2026-12-05", [...ids].reverse()));
	});

	it("varies across days and stays in the candidates", () => {
		const picks = new Set(Array.from({ length: 30 }, (_, i) => pickDaily(addDays("2026-12-01", i), ids)));
		expect(picks.size).toBeGreaterThan(1);
		for (const p of picks) expect(ids).toContain(p);
		expect(pickDaily("2026-12-05", [])).toBeNull();
	});

	it("alternates the kind day by day", () => {
		expect(kindOf("2026-12-05")).not.toBe(kindOf("2026-12-06"));
	});

	it("lines up the real text with two decoys and a matching answer key", () => {
		const { options, answer } = lineUp("2026-12-05", "real", ["a", "b", "c", "a"]);
		expect(options).toHaveLength(3);
		expect(options.find((o) => o.key === answer)?.text).toBe("real");
		expect(lineUp("2026-12-05", "real", ["c", "b", "a"])).toEqual({ options, answer });
	});

	it("counts down to the next Swiss midnight", () => {
		expect(msUntilNextDay(Date.UTC(2026, 11, 5, 22, 59, 59))).toBe(1000);
		expect(msUntilNextDay(Date.UTC(2026, 11, 5, 23, 0, 0))).toBe(24 * 3600 * 1000);
	});

	it("counts a 23-hour day when the clocks go forward", () => {
		expect(msUntilNextDay(Date.UTC(2027, 2, 27, 23, 0, 0))).toBe(23 * 3600 * 1000);
	});

	it("uses the Swiss calendar day", () => {
		expect(dayKey(Date.UTC(2026, 11, 5, 23, 30))).toBe("2026-12-06");
	});
});

describe("streak", () => {
	it("counts consecutive days ending today or yesterday", () => {
		expect(streakOf(["2026-12-03", "2026-12-04", "2026-12-05"], "2026-12-05").streak).toBe(3);
		expect(streakOf(["2026-12-03", "2026-12-04"], "2026-12-05").streak).toBe(2);
		expect(streakOf(["2026-12-02"], "2026-12-05").streak).toBe(0);
	});

	it("remembers the best run", () => {
		expect(streakOf(["2026-11-01", "2026-11-02", "2026-11-03", "2026-12-05"], "2026-12-05")).toEqual({ streak: 1, best: 3 });
	});

	it("lays out the last seven days", () => {
		const week = weekOf(
			new Map([
				["2026-12-04", false],
				["2026-12-05", true],
			]),
			"2026-12-05",
		);
		expect(week).toEqual(["none", "none", "none", "none", "none", "wrong", "right"]);
	});
});
