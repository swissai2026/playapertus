import { normalizeWord } from "./common";

/** A word Apertus expects in the blank, with the probability of its first token. */
export interface Candidate {
	word: string;
	probability: number;
}

/**
 * Words that start a phrase rather than answer it ("a", "called", "le", "sehr").
 * A sentence continuation often begins with one; they are never the answer.
 */
const FUNCTION_WORDS = new Set(
	[
		"a an the this that these those it its they them their there he she we you i is are was be being called known named considered said very rather quite so too more most not no to of in on at for by with as and or but what which who just really usually often always also still already only even because when like",
		"un une le la les l des du de d ce cet cette ces il elle ils elles on nous vous je est sont etre tres plutot assez si pas en au aux a et ou mais qui que dans pour par avec souvent toujours vraiment aussi encore deja juste meme parce quand comme",
		"ein eine einen einem einer der die das den dem des es er sie wir ihr ich ist sind sein sehr eher ziemlich so zu nicht kein keine in im am an auf fur mit und oder aber wer was als oft immer wirklich auch noch schon nur eigentlich ganz dass weil wenn wie",
		"un uno una il lo la i gli le l del della dei di da e ed o ma che chi in nel nella con per molto piuttosto abbastanza cosi non sempre spesso davvero anche ancora gia solo perche quando come",
	]
		.join(" ")
		.split(" "),
);

export function isFunctionWord(text: string): boolean {
	return FUNCTION_WORDS.has(firstWord(text));
}

function firstWord(text: string): string {
	return normalizeWord(text).split(" ")[0] ?? "";
}

/**
 * Do two short answers name the same thing? Compares first words, allowing
 * one to be a prefix of the other ("stop" / "stops", a token / its word).
 */
export function sameWord(a: string, b: string): boolean {
	const x = firstWord(a);
	const y = firstWord(b);
	if (!x || !y) return false;
	if (x === y) return true;
	const [short, long] = x.length <= y.length ? [x, y] : [y, x];
	return short.length >= 3 && long.startsWith(short);
}

/**
 * Turn the first token's alternatives into distinct words: drop
 * punctuation-only tokens, merge tokens naming the same word, best first.
 */
export function candidates(top: { token: string; probability: number }[], limit = 5): Candidate[] {
	const merged: Candidate[] = [];
	for (const { token, probability } of top) {
		const word = token.trim();
		if (!firstWord(word) || isFunctionWord(word)) continue;
		const existing = merged.find((c) => sameWord(c.word, word));
		if (existing) existing.probability += probability;
		else merged.push({ word, probability });
	}
	return merged.sort((a, b) => b.probability - a.probability).slice(0, limit);
}

/** Group answers that name the same thing; each group keeps its first spelling. */
export function groupAnswers(answers: Record<string, string>): { text: string; players: string[] }[] {
	const groups: { text: string; players: string[] }[] = [];
	for (const [player, text] of Object.entries(answers)) {
		const group = groups.find((g) => sameWord(g.text, text));
		if (group) group.players.push(player);
		else groups.push({ text, players: [player] });
	}
	return groups.sort((a, b) => b.players.length - a.players.length);
}
