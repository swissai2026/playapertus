import { describe, expect, it } from "vitest";
import { atlas, dataset, evidencePage, realRounds } from "../src/server/db/queries";
import { memoryD1 } from "./d1";

const MODEL_A = "swiss-ai/apertus-v1.5-70b";
const MODEL_B = "swiss-ai/apertus-8b-instruct";

let counter = 0;
async function add(d1: D1Database, row: { model: string; level: string; score: number; trap?: boolean; source?: string }) {
	counter += 1;
	await d1
		.prepare(
			`INSERT INTO evidence (id, game_id, game, party, round, created_at, model, language, level, topic, prompt, model_output, score, outcome, detail, source)
			 VALUES (?, 'g', 'tour', 'ABCD', 1, ?, ?, 'gsw', ?, 'idiom', 'p', 'o', ?, 'right', ?, ?)`,
		)
		.bind(`e${counter}`, counter, row.model, row.level, row.score, JSON.stringify(row.trap ? { trap: true } : {}), row.source ?? "play")
		.run();
}

async function seeded() {
	const d1 = memoryD1();
	await add(d1, { model: MODEL_A, level: "easy", score: 1 });
	await add(d1, { model: MODEL_A, level: "easy", score: 1 });
	await add(d1, { model: MODEL_A, level: "hard", score: 0 });
	await add(d1, { model: MODEL_B, level: "easy", score: 0.5 });
	await add(d1, { model: MODEL_B, level: "hard", score: 0 });
	await add(d1, { model: MODEL_B, level: "hard", score: 0, source: "sim" });
	return d1;
}

describe("atlas levels and models", () => {
	it("counts each model and level once, whatever the filter", async () => {
		const d1 = await seeded();
		const data = await atlas(d1, "all", { level: "hard", model: MODEL_A });
		const cell = (model: string, level: string) => data.compare.find((c) => c.model === model && c.level === level);
		expect(cell(MODEL_A, "easy")).toMatchObject({ n: 2, score: 1 });
		expect(cell(MODEL_A, "hard")).toMatchObject({ n: 1, score: 0 });
		expect(cell(MODEL_B, "easy")).toMatchObject({ n: 1, score: 0.5 });
		expect(cell(MODEL_B, "hard")).toMatchObject({ n: 2, score: 0 });
		expect(data.byLevel.find((l) => l.level === "easy")).toMatchObject({ n: 3 });
		expect(data.byLevel.find((l) => l.level === "hard")).toMatchObject({ n: 3 });
	});

	it("narrows every other aggregate by level and model", async () => {
		const d1 = await seeded();
		expect((await atlas(d1, "all")).totals.rounds).toBe(6);
		expect((await atlas(d1, "all", { level: "easy" })).totals).toMatchObject({ rounds: 3 });
		expect((await atlas(d1, "all", { model: MODEL_B })).totals.rounds).toBe(3);
		expect((await atlas(d1, "all", { level: "hard", model: MODEL_B })).totals).toMatchObject({ rounds: 2, score: 0 });
		expect((await atlas(d1, "play", { level: "hard", model: MODEL_B })).totals.rounds).toBe(1);
	});

	it("ignores a level or model that is not valid", async () => {
		const d1 = await seeded();
		const data = await atlas(d1, "all", { level: "nope" as never, model: "x'; DROP TABLE evidence; --" });
		expect(data.totals.rounds).toBe(6);
	});
});

describe("traps", () => {
	it("never count as Apertus results", async () => {
		const d1 = await seeded();
		await add(d1, { model: MODEL_A, level: "easy", score: 0.5, trap: true });
		await add(d1, { model: MODEL_A, level: "hard", score: 0.5, trap: true, source: "sim" });
		const data = await atlas(d1, "all");
		expect(data.totals.rounds).toBe(6);
		expect(data.simulated).toBe(1);
		expect(data.compare.reduce((n, c) => n + c.n, 0)).toBe(6);
		expect(data.byLevel.reduce((n, l) => n + l.n, 0)).toBe(6);
		expect(data.byModel.reduce((n, m) => n + m.n, 0)).toBe(6);
		expect(data.timeline.reduce((n, b) => n + b.n, 0)).toBe(6);
		expect(data.lenses.reduce((n, l) => n + l.n, 0)).toBe(6);
		expect(await realRounds(d1)).toBe(5);
	});

	it("stay out of the explorer and the dataset", async () => {
		const d1 = await seeded();
		await add(d1, { model: MODEL_A, level: "easy", score: 0.5, trap: true });
		expect((await evidencePage(d1, {})).total).toBe(6);
		const { evidence } = await dataset(d1);
		expect(evidence).toHaveLength(6);
		expect(evidence[0]).toHaveProperty("level");
		expect(evidence[0]).toHaveProperty("model");
	});
});
