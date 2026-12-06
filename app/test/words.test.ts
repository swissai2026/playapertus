import { describe, expect, it } from "vitest";
import { candidates, groupAnswers, isFunctionWord, sameWord } from "../src/server/games/words";

describe("sameWord", () => {
	it("matches case, accents and inflection by prefix", () => {
		expect(sameWord("Fondue", "fondue!")).toBe(true);
		expect(sameWord("pünktlich", "punktlich sein")).toBe(true);
		expect(sameWord("stop", "stops")).toBe(true);
	});

	it("finds every word of the shorter answer in the longer one, in any order", () => {
		expect(sameWord("make noise", "Make noises")).toBe(true);
		expect(sameWord("make", "make noise")).toBe(true);
		expect(sameWord("the bells", "bells")).toBe(true);
		expect(sameWord("Cows", "meeting cows")).toBe(true);
		expect(sameWord("make noise", "make a cake")).toBe(false);
	});

	it("reads number words as digits in every language", () => {
		expect(sameWord("15", "fifteen")).toBe(true);
		expect(sameWord("5", "five")).toBe(true);
		expect(sameWord("quinze", "15 minutes")).toBe(true);
		expect(sameWord("fünf", "5")).toBe(true);
		expect(sameWord("dieci", "10")).toBe(true);
		expect(sameWord("100", "1000")).toBe(false);
		expect(sameWord("15", "5")).toBe(false);
	});

	it("forgives a typo in a long word, not a different short one", () => {
		expect(sameWord("fastnacht", "Fasnacht")).toBe(true);
		expect(sameWord("caras", "carac")).toBe(true);
		expect(sameWord("Läckerli", "Leckerli")).toBe(true);
		expect(sameWord("nice", "rice")).toBe(false);
		expect(sameWord("freundlich", "gründlich")).toBe(false);
	});

	it("splits words at hyphens and apostrophes", () => {
		expect(sameWord("l'église", "église")).toBe(true);
		expect(sameWord("peut-être", "peut être")).toBe(true);
	});

	it("keeps an answer apart from its negation", () => {
		expect(sameWord("no pets", "pets")).toBe(false);
		expect(sameWord("no", "no")).toBe(true);
		expect(sameWord("never", "Never")).toBe(true);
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
