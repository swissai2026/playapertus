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

/** Number words in each language, as digits; "un", "ein" and "uno" stay articles. */
const NUMBERS: Record<string, string> = Object.fromEntries(
	[
		"zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty",
		"zero _ deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze seize dixsept dixhuit dixneuf vingt",
		"null eins zwei drei vier funf sechs sieben acht neun zehn elf zwolf dreizehn vierzehn funfzehn sechzehn siebzehn achtzehn neunzehn zwanzig",
		"zero _ due tre quattro cinque sei sette otto nove dieci undici dodici tredici quattordici quindici sedici diciassette diciotto diciannove venti",
	].flatMap((line) => line.split(" ").map((word, n) => [word, String(n)])),
);
for (const [tens, ...names] of [
	["30", "thirty", "trente", "dreissig", "trenta"],
	["40", "forty", "quarante", "vierzig", "quaranta"],
	["50", "fifty", "cinquante", "funfzig", "cinquanta"],
	["60", "sixty", "soixante", "sechzig", "sessanta"],
	["100", "hundred", "cent", "hundert", "cento"],
] as const)
	for (const name of names) NUMBERS[name] = tens;
delete NUMBERS._;

/** Words that turn an answer into its opposite: "no pets" never names the same thing as "pets". */
const NEGATIONS = new Set(
	"no not never none nothing nobody without non ne pas jamais rien aucun aucune sans nein nicht nie kein keine keinen nichts ohne mai niente nessuno senza".split(
		" ",
	),
);

/** Lower case, no accents or punctuation, number words as digits; "peut-être" and "l'église" split at the mark. */
function words(text: string): string[] {
	return normalizeWord(text.replace(/ß/g, "ss").replace(/[-'’]/g, " "))
		.split(/\s+/)
		.filter(Boolean)
		.map((w) => NUMBERS[w] ?? w);
}

/** The words that carry meaning, in order; an answer of filler only keeps its filler. */
function contentWords(text: string): string[] {
	const all = words(text);
	const content = all.filter((w) => !FUNCTION_WORDS.has(w));
	return content.length ? content : all;
}

/** Edits (insert, delete, change or swap two neighbours) from one word to the other. */
function edits(a: string, b: string): number {
	const d = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
	for (let i = 1; i <= a.length; i++)
		for (let j = 1; j <= b.length; j++) {
			const row = d[i] as number[];
			const up = d[i - 1] as number[];
			row[j] = Math.min((up[j] as number) + 1, (row[j - 1] as number) + 1, (up[j - 1] as number) + (a[i - 1] === b[j - 1] ? 0 : 1));
			if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
				row[j] = Math.min(row[j] as number, ((d[i - 2] as number[])[j - 2] as number) + 1);
		}
	return (d[a.length] as number[])[b.length] as number;
}

/**
 * One word for the other: the same, one a prefix of the other ("stop" / "stops", a token / its word),
 * or a typo away with the same first letter ("fastnacht" / "fasnacht"). Numbers only ever match themselves.
 */
function sameSingle(x: string, y: string): boolean {
	if (x === y) return true;
	if (/\d/.test(x) || /\d/.test(y)) return false;
	const [short, long] = x.length <= y.length ? [x, y] : [y, x];
	if (short.length >= 3 && long.startsWith(short)) return true;
	// People rarely mistype the first letter: "freundlich" is not a typo of "gründlich".
	return short.length >= 5 && x[0] === y[0] && edits(x, y) <= (short.length >= 8 ? 2 : 1);
}

const negated = (text: string) => words(text).some((w) => NEGATIONS.has(w));

/**
 * Do two short answers name the same thing? Every meaningful word of the shorter
 * answer has to be in the longer one, in any order: "cows" and "meeting cows" agree,
 * "make noise" and "make a cake" do not. A negation on one side only keeps them apart.
 */
export function sameWord(a: string, b: string): boolean {
	const x = contentWords(a);
	const y = contentWords(b);
	if (!x.length || !y.length || negated(a) !== negated(b)) return false;
	const [short, long] = x.length <= y.length ? [x, y] : [y, x];
	const free = [...long];
	for (const word of short) {
		const at = free.findIndex((w) => sameSingle(word, w));
		if (at < 0) return false;
		free.splice(at, 1);
	}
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
