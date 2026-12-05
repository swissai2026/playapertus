import { CANTONS, type CantonCode, canton } from "../../shared/cantons";
import type { HumanAnswer } from "../../shared/evidence";
import type { Locale, LocalizedText } from "../../shared/locale";
import type { GameContext, GamePlayer } from "../engine";
import { sample, shuffle } from "../engine";

/** A place a round is about, with the variety locals write in. */
export interface Place {
	canton: CantonCode;
	town: string;
	/** Language code of how locals write casually: gsw for Swiss German. */
	language: string;
	/** UI locale closest to that language, for picking prompt text. */
	locale: Locale;
}

export function placeOf(code: CantonCode): Place {
	const c = canton(code);
	const main = c.languages[0] ?? "de";
	const language = main === "de" ? "gsw" : main;
	const locale: Locale = main === "rm" ? "de" : main;
	return { canton: code, town: c.town, language, locale };
}

/**
 * Places for a game's rounds: first the players' own cantons (they are the
 * experts), then well-populated cantons from each language region.
 */
export function placesFor(players: GamePlayer[], rounds: number, random: () => number): Place[] {
	const own = shuffle([...new Set(players.map((p) => p.canton).filter((c): c is CantonCode => c !== null))], random);
	const fallback = shuffle(
		CANTONS.filter((c) => !own.includes(c.code) && c.population > 150_000).map((c) => c.code),
		random,
	);
	const codes = [...own, ...fallback];
	while (codes.length < rounds) codes.push(sample(CANTONS, random).code);
	return codes.slice(0, rounds).map(placeOf);
}

export const LANGUAGE_NAMES: Record<string, string> = {
	gsw: "Swiss German dialect",
	de: "German",
	fr: "French",
	it: "Italian",
	rm: "Romansh",
	en: "English",
};

export function languageName(code: string): string {
	return LANGUAGE_NAMES[code] ?? code;
}

/** Most answers a vote can show and stay readable on a phone. */
export const MAX_WRITERS = 7;

/**
 * Writers for a round. Everyone writes in small rooms; in big rooms a
 * rotating group writes and everyone votes, so nobody waits long for a turn.
 */
export function pickWriters(players: GamePlayer[], round: number, max = MAX_WRITERS): string[] {
	const ids = players.map((p) => p.id).sort();
	if (ids.length <= max) return ids;
	const start = (round * max) % ids.length;
	return Array.from({ length: max }, (_, i) => ids[(start + i) % ids.length] as string);
}

/** Let players who connected after the round started write too, while there is room and they fit. */
export function admitWriters(writers: string[], ctx: GameContext<unknown>, fits: (player: GamePlayer) => boolean = () => true) {
	for (const p of ctx.players()) {
		if (writers.length < MAX_WRITERS && !writers.includes(p.id) && fits(p)) writers.push(p.id);
	}
}

/** Every connected player among `ids` has submitted. False when nobody is left to wait for. */
export function allDone(ids: string[], done: Record<string, unknown>, ctx: GameContext<unknown>): boolean {
	const here = ids.filter((id) => ctx.player(id)?.connected);
	return here.length > 0 && here.every((id) => id in done);
}

/** Anonymous voting options: authors shuffled behind the letters A, B, C... */
export function labelOptions(authors: string[], random: () => number): { order: string[]; keys: Record<string, string> } {
	const shuffled = shuffle(authors, random);
	const order = shuffled.map((_, i) => String.fromCharCode(65 + i));
	return { order, keys: Object.fromEntries(order.map((key, i) => [key, shuffled[i] as string])) };
}

/** Answers that read the same share one option: a text shown twice would stand out from the rest. */
export function sameText(text: string): string {
	return normalizeWord(text).replace(/\s+/g, " ") || text.trim().toLowerCase();
}

interface Ballot {
	answers: Record<string, string>;
	order: string[];
	keys: Record<string, string>;
}

/** Voting options: one per distinct answer, plus one for `special` (the real meaning, Apertus). Each key names the answer's first writer. */
export function labelAnswers(answers: Record<string, string>, special: string, random: () => number): Pick<Ballot, "order" | "keys"> {
	const texts = new Set<string>();
	const firsts = Object.keys(answers).filter((id) => {
		const text = sameText(answers[id] ?? "");
		if (texts.has(text)) return false;
		texts.add(text);
		return true;
	});
	return labelOptions([...firsts, special], random);
}

/** Writers behind an option, in the order they wrote; empty for the special option. */
export function writersOf(ballot: Ballot, key: string): string[] {
	const first = ballot.keys[key];
	if (!first || !(first in ballot.answers)) return [];
	const text = sameText(ballot.answers[first] ?? "");
	return Object.keys(ballot.answers).filter((id) => sameText(ballot.answers[id] ?? "") === text);
}

/** The option a player wrote, which they may not vote for. */
export function ownOption(ballot: Ballot, playerId: string): string | null {
	return ballot.order.find((key) => writersOf(ballot, key).includes(playerId)) ?? null;
}

/** Votes per option key, and the voters behind each. */
export function votersOf(votes: Record<string, string>, key: string): string[] {
	return Object.entries(votes)
		.filter(([, option]) => option === key)
		.map(([id]) => id);
}

export function humanAnswers(texts: Record<string, string>, votes: (playerId: string) => number): HumanAnswer[] {
	return Object.entries(texts).map(([playerId, text]) => ({ playerId, text, votes: votes(playerId) }));
}

export function englishOf(text: LocalizedText): string {
	return text.en;
}

/** Normalize a short free-text answer for comparison. */
export function normalizeWord(text: string): string {
	return text
		.toLowerCase()
		.normalize("NFD")
		.replace(/[̀-ͯ]/g, "")
		.replace(/[^a-z0-9 ]/g, "")
		.trim();
}

export const SECOND = 1000;
