import { CANTONS, type CantonCode } from "../../shared/cantons";
import type { RoundLevel } from "../../shared/levels";
import type { Cliche, Expression, Situation, Tier, Trap } from "../content";
import type { GamePlayer } from "../engine";
import { sample, shuffle } from "../engine";
import { type Place, placeOf } from "./common";

type Who = Pick<GamePlayer, "canton"> & { languages: readonly string[] };

/**
 * Could this player know the expression? Tier 0 is guessable by anyone. Tiers 1
 * and 2 need its language. Tier 3 needs someone from where it is used.
 */
export function canKnow(player: Who, expression: Pick<Expression, "language" | "cantons" | "tier">): boolean {
	if (expression.tier === 0) return true;
	if (!player.languages.includes(expression.language)) return false;
	return expression.tier < 3 || (player.canton !== null && expression.cantons.includes(player.canton));
}

/** Could this player tell that the claim is false? Tier 0 is obvious to anyone, tier 1 to anyone who knows Switzerland or speaks its language, tier 2 to someone who lives here. */
export function canTell(player: Who, trap: Pick<Trap, "language" | "tier">): boolean {
	if (trap.tier === 0) return true;
	if (trap.language) return player.languages.includes(trap.language);
	return trap.tier === 1 || player.canton !== null;
}

/** The tiers a round of each level draws from. */
const TIERS: Record<RoundLevel, Tier[]> = { easy: [0, 1], medium: [1, 2], hard: [2, 3] };

/** Draw the first of several candidate lists that has something left. */
function firstOf<T>(...lists: T[][]): T {
	const found = lists.find((list) => list.length > 0)?.[0];
	if (found === undefined) throw new Error("nothing to draw from");
	return found;
}

/**
 * Expressions for a game, one per round level. Each has a player who can know
 * it, so a vote always has someone to anchor it. An easy round also needs
 * two in five of the room to know it, unless anyone can guess it. A room that
 * tells us little gets the closest tier that anyone can guess.
 */
export function fairExpressions(pool: Expression[], players: Who[], levels: RoundLevel[], random: () => number): Expression[] {
	const shuffled = shuffle(pool, random);
	const fair = shuffled.filter((e) => players.some((p) => canKnow(p, e)));
	const known = (e: Expression) => players.filter((p) => canKnow(p, e)).length;
	const chosen: Expression[] = [];
	for (const level of levels) {
		const band = TIERS[level];
		const free = (list: Expression[]) => list.filter((e) => !chosen.includes(e));
		const gap = (e: Expression) => Math.min(...band.map((t) => Math.abs(t - e.tier)));
		const inBand = free(fair).filter((e) => band.includes(e.tier));
		chosen.push(
			firstOf(
				level === "easy" ? inBand.filter((e) => e.tier === 0 || known(e) * 5 >= players.length * 2) : [],
				inBand,
				free(fair).sort((a, b) => gap(a) - gap(b)),
				free(shuffled).sort((a, b) => gap(a) - gap(b)),
			),
		);
	}
	return chosen;
}

/** Traps for a game, one per round level, each one that someone in the room can tell is false. */
export function trapsFor(pool: Trap[], players: Who[], levels: RoundLevel[], random: () => number): Trap[] {
	const shuffled = shuffle(pool, random);
	const fair = shuffled.filter((t) => players.some((p) => canTell(p, t)));
	const chosen: Trap[] = [];
	for (const level of levels) {
		const band = TIERS[level];
		const free = (list: Trap[]) => list.filter((t) => !chosen.includes(t));
		const gap = (t: Trap) => Math.min(...band.map((b) => Math.abs(b - t.tier)));
		chosen.push(
			firstOf(
				free(fair).filter((t) => band.includes(t.tier)),
				free(fair).sort((a, b) => gap(a) - gap(b)),
				free(shuffled).sort((a, b) => gap(a) - gap(b)),
			),
		);
	}
	return chosen;
}

/**
 * Clichés for a game, one per round level. Easy rounds are about Switzerland as a whole.
 * Harder rounds are about a canton someone in the room is from, then a canton that speaks
 * the room's languages, then Switzerland as a whole.
 */
export function clichesFor(cliches: Cliche[], players: Who[], levels: RoundLevel[], random: () => number): Cliche[] {
	const home = new Set(players.map((p) => p.canton).filter((c) => c !== null));
	const spoken = new Set(players.flatMap((p) => p.languages).map((l) => (l === "gsw" ? "de" : l)));
	const region = new Set(CANTONS.filter((c) => spoken.has(c.languages[0] ?? "")).map((c) => c.code));
	const shuffled = shuffle(cliches, random);
	const chosen: Cliche[] = [];
	for (const level of levels) {
		const free = shuffled.filter((c) => !chosen.includes(c));
		const national = free.filter((c) => c.canton === null);
		const atHome = free.filter((c) => c.canton !== null && home.has(c.canton));
		const nearby = free.filter((c) => c.canton !== null && region.has(c.canton));
		chosen.push(
			firstOf(
				level === "easy" ? national : [],
				atHome.filter((c) => !c.outsider),
				atHome,
				nearby,
				national,
				free,
			),
		);
	}
	return chosen;
}

/** How demanding a situation is to answer: everyday ones first, wordplay and paperwork last. */
const SITUATION_LEVELS: Record<string, RoundLevel> = {
	everyday: "easy",
	weather: "easy",
	food: "easy",
	family: "easy",
	transport: "easy",
	neighbours: "easy",
	sport: "easy",
	work: "medium",
	tone: "medium",
	festivals: "medium",
	humour: "hard",
	bureaucracy: "hard",
};

/** Situations for a game, one per round level. */
export function situationsFor(situations: Situation[], levels: RoundLevel[], random: () => number): Situation[] {
	const shuffled = shuffle(situations, random);
	const chosen: Situation[] = [];
	for (const level of levels) {
		const free = shuffled.filter((s) => !chosen.includes(s));
		chosen.push(
			firstOf(
				free.filter((s) => (SITUATION_LEVELS[s.topic] ?? "medium") === level),
				free,
			),
		);
	}
	return chosen;
}

/** Whose way of writing Apertus poses as in a round, and the player it is borrowed from. */
export interface Persona {
	player: string;
	place: Place;
}

/** Where people who write a language, but name no canton, come from. */
const HOME_OF: Record<string, CantonCode> = { gsw: "ZH", de: "ZH", fr: "VD", it: "TI", rm: "GR" };

/** A place for a player: their canton, else one that speaks their language, else any large canton. */
function placeFor(player: Who, random: () => number): Place {
	if (player.canton) return placeOf(player.canton);
	const language = player.languages.find((l) => l in HOME_OF);
	if (language) return placeOf(HOME_OF[language] as CantonCode);
	return placeOf(
		sample(
			CANTONS.filter((c) => c.population > 150_000),
			random,
		).code,
	);
}

/** Apertus poses as a different player in each round, in turn. */
export function personasFor(players: GamePlayer[], rounds: number, random: () => number): Persona[] {
	const order = shuffle(players, random);
	return Array.from({ length: rounds }, (_, i) => {
		const player = order[i % order.length] as GamePlayer;
		return { player: player.id, place: placeFor(player, random) };
	});
}
