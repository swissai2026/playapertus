import { describe, expect, it } from "vitest";
import type { Apertus, ChatResult } from "../src/server/apertus";
import { expectedWords } from "../src/server/games/cliche";

const PROMPT = 'Missing words: "';

/** A model that ranks first tokens, then writes each answer out token by token. */
function scripted(first: [string, number][], rest: Record<string, [string, number][]>): Apertus {
	const tokens = (list: [string, number][]) => list.map(([token, probability]) => ({ token, probability, top: [] }));
	return {
		complete: async (prompt: string, options: { purpose: string }): Promise<ChatResult> => {
			const reply =
				options.purpose === "cliche.rank"
					? [{ token: first[0]?.[0] ?? "", probability: first[0]?.[1] ?? 0, top: tokens(first) }]
					: tokens(rest[prompt.slice(PROMPT.length)] ?? []);
			return {
				text: "",
				model: "test",
				latencyMs: 0,
				usage: { promptTokens: 0, completionTokens: 0, reasoningTokens: 0, cachedTokens: 0 },
				tokens: reply,
			};
		},
	} as unknown as Apertus;
}

describe("expectedWords", () => {
	it("completes each first token into a whole answer, words included, up to the closing quote", async () => {
		const apertus = scripted(
			[
				[" make", 0.5],
				[" work", 0.2],
				[" the", 0.1],
			],
			{
				" make": [
					[" noise", 0.8],
					['"', 0.9],
				],
				" work": [['."', 0.7]],
				" the": [[' lawn"', 0.5]],
			},
		);
		const list = await expectedWords(apertus, PROMPT);
		expect(list.map((c) => c.word)).toEqual(["make noise", "work", "the lawn"]);
		expect(list[0]?.probability).toBeCloseTo(0.4);
		expect(list[1]?.probability).toBeCloseTo(0.2 * 0.7);
		expect(list[2]?.probability).toBeCloseTo(0.05);
	});

	it("leaves out an answer that never closes", async () => {
		const apertus = scripted([[" go", 0.5]], { " go": Array.from({ length: 10 }, () => [" on", 0.9] as [string, number]) });
		expect(await expectedWords(apertus, PROMPT)).toEqual([]);
	});
});
