import { describe, expect, it } from "vitest";
import { dailyState } from "../src/server/daily";
import { memoryD1 } from "./d1";

const DAY = "2026-12-05";

/** A Not From Here round with Apertus's message and three human answers. */
async function round(d1: D1Database, id: string, source: string) {
	await d1
		.prepare(
			`INSERT INTO evidence (id, game_id, game, party, round, created_at, model, language, topic, prompt, model_output, score, outcome, detail, source)
			 VALUES (?, 'g', 'impostor', 'ABCD', 1, 0, 'm', 'fr', 'idiom', 'Say it is cold.', 'il caille dehors', 1, 'caught', ?, ?)`,
		)
		.bind(id, JSON.stringify({ town: "Lausanne" }), source)
		.run();
	for (const [i, text] of ["il fait frisquet", "ça pèle", "on se gèle"].entries()) {
		await d1
			.prepare("INSERT INTO answers (id, evidence_id, player_id, text, language, votes, created_at) VALUES (?, ?, ?, ?, 'fr', 0, 0)")
			.bind(`${id}-${i}`, id, `p${i}`, text)
			.run();
	}
}

describe("dailyState", () => {
	it("builds the puzzle from a round people played", async () => {
		const d1 = memoryD1();
		await round(d1, "real", "play");
		const state = await dailyState(d1, "viewer", DAY, 0);
		expect(state?.puzzle.prompt).toBe("Say it is cold.");
		expect(state?.puzzle.options.map((o) => o.text)).toContain("il caille dehors");
	});

	it("never uses simulated rounds, whose answers do not answer the prompt", async () => {
		const d1 = memoryD1();
		await round(d1, "sim", "sim");
		expect(await dailyState(d1, "viewer", DAY, 0)).toBeNull();
	});
});
