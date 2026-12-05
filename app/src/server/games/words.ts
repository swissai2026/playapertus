import { normalizeWord } from "./common";

/** What Apertus expects in the blank, one word or a few, with its probability. */
export interface Candidate {
	word: string;
	probability: number;
}

/**
 * Words that start a phrase rather than answer it ("a", "called", "le", "sehr"):
 * never an answer for a blank. Yes and no stay out of this list, they can be one.
 */
const FUNCTION_WORDS = new Set(
	[
		"a an the this that these those it its they them their there he she we you i is are was be being called known named considered said very rather quite so too more most not to of in on at for by with as and or but what which who just really usually often always also still already only even because when like",
		"un une le la les l des du de d ce cet cette ces il elle ils elles on nous vous je est sont etre tres plutot assez pas en au aux a et ou mais qui que dans pour par avec souvent toujours vraiment aussi encore deja juste meme parce quand comme",
		"ein eine einen einem einer der die das den dem des es er sie wir ihr ich ist sind sein sehr eher ziemlich so zu nicht kein keine in im am an auf fur mit und oder aber wer was als oft immer wirklich auch noch schon nur eigentlich ganz dass weil wenn wie",
		"un uno una il lo la i gli le l del della dei di da e ed o ma che chi in nel nella con per molto piuttosto abbastanza cosi sempre spesso davvero anche ancora gia solo perche quando come",
	]
		.join(" ")
		.split(" "),
);

/** Is there nothing in this answer but filler ("a", "called", "le", "sehr")? */
export function isFunctionWord(text: string): boolean {
	return words(text).every((w) => FUNCTION_WORDS.has(w));
}

function words(text: string): string[] {
	return normalizeWord(text).split(/\s+/).filter(Boolean);
}

/** The words that carry meaning, in order; an answer of filler only keeps its filler. */
function contentWords(text: string): string[] {
	const all = words(text);
	const content = all.filter((w) => !FUNCTION_WORDS.has(w));
	return content.length ? content : all;
}

/** One word for the other, allowing one to be a prefix of the other ("stop" / "stops", a token / its word). */
function sameSingle(x: string, y: string): boolean {
	if (x === y) return true;
	const [short, long] = x.length <= y.length ? [x, y] : [y, x];
	return short.length >= 3 && long.startsWith(short);
}

/**
 * Do two short answers name the same thing? Their meaningful words are compared
 * in order, as far as the shorter one goes: "make" and "make noise" agree,
 * "make noise" and "make a cake" do not.
 */
export function sameWord(a: string, b: string): boolean {
	const x = contentWords(a);
	const y = contentWords(b);
	if (!x.length || !y.length) return false;
	const n = Math.min(x.length, y.length);
	for (let i = 0; i < n; i++) if (!sameSingle(x[i] as string, y[i] as string)) return false;
	return true;
}

/**
 * Turn Apertus's answers into distinct ones: drop punctuation and filler,
 * merge answers naming the same thing, best first.
 */
export function candidates(top: { token: string; probability: number }[], limit = 5): Candidate[] {
	const merged: Candidate[] = [];
	for (const { token, probability } of top) {
		const word = token.trim();
		if (!words(word).length || isFunctionWord(word)) continue;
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
