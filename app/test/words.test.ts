import { describe, expect, it } from "vitest";
import { candidates, groupAnswers, isFunctionWord, sameWord } from "../src/server/games/words";

describe("sameWord", () => {
	it("matches case, accents and inflection by prefix", () => {
		expect(sameWord("Fondue", "fondue!")).toBe(true);
		expect(sameWord("pünktlich", "punktlich sein")).toBe(true);
		expect(sameWord("stop", "stops")).toBe(true);
	});

	it("compares answers of several words word by word, as far as the shorter goes", () => {
		expect(sameWord("make noise", "Make noises")).toBe(true);
		expect(sameWord("make", "make noise")).toBe(true);
		expect(sameWord("the bells", "bells")).toBe(true);
		expect(sameWord("make noise", "make a cake")).toBe(false);
		expect(sameWord("noise", "make noise")).toBe(false);
	});

	it("does not match short or different words", () => {
		expect(sameWord("ca", "cash")).toBe(false);
		expect(sameWord("slow", "polite")).toBe(false);
		expect(sameWord("", "x")).toBe(false);
	});
});

describe("candidates", () => {
	it("drops punctuation and function words, merges variants, ranks by probability", () => {
		const list = candidates([
			{ token: " slow", probability: 0.3 },
			{ token: "\n", probability: 0.2 },
			{ token: " polite", probability: 0.25 },
			{ token: "Slow", probability: 0.1 },
			{ token: " a", probability: 0.5 },
			{ token: " called", probability: 0.4 },
		]);
		expect(list.map((c) => c.word)).toEqual(["slow", "polite"]);
		expect(list[0]?.probability).toBeCloseTo(0.4);
	});
});

describe("groupAnswers", () => {
	it("groups players who said the same thing, biggest group first", () => {
		const groups = groupAnswers({ a: "slow", b: "polite", c: "Slow!", d: "slowly" });
		expect(groups[0]).toEqual({ text: "slow", players: ["a", "c", "d"] });
		expect(groups[1]?.players).toEqual(["b"]);
	});
});

describe("isFunctionWord", () => {
	it("treats fillers and conjunctions as no answer in every language", () => {
		for (const word of ["auch", "dass", "aussi", "anche", "also"]) expect(isFunctionWord(word)).toBe(true);
		for (const word of ["sparsam", "lents", "pünktlich", "puntuali"]) expect(isFunctionWord(word)).toBe(false);
	});

	it("keeps yes and no, which can fill a blank", () => {
		for (const word of ["no", "non", "nein", "ja", "oui", "sì", "yes"]) expect(isFunctionWord(word)).toBe(false);
	});
});
