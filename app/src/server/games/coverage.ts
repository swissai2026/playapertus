import { canton } from "../../shared/cantons";
import type { Cliche, Expression } from "../content";
import type { GamePlayer } from "../engine";
import { shuffle } from "../engine";
import { MAX_WRITERS, type Place, pickWriters } from "./common";

type Who = Pick<GamePlayer, "canton" | "locale">;

/** Language codes a player can speak: their canton's languages and their app language. German includes Swiss German. */
export function languagesOf(player: Who): Set<string> {
	const languages = new Set<string>(player.canton ? canton(player.canton).languages : []);
	if (player.locale !== "en") languages.add(player.locale);
	if (languages.has("de")) languages.add("gsw");
	return languages;
}

/**
 * Could this player know the expression? Tier 0 is guessable by anyone. Tiers 1
 * and 2 need its language. Tier 3 needs someone from where it is used.
 */
export function canKnow(player: Who, expression: Pick<Expression, "language" | "cantons" | "tier">): boolean {
	if (expression.tier === 0) return true;
	if (!languagesOf(player).has(expression.language)) return false;
	return expression.tier < 3 || (player.canton !== null && expression.cantons.includes(player.canton));
}

/**
 * Expressions for a game: each one has a player who can know it, so a vote
 * always has someone to anchor it. Easiest first, hardest last. A room that
 * tells us little gets the easiest of the rest.
 */
export function fairExpressions(pool: Expression[], players: Who[], rounds: number, random: () => number): Expression[] {
	const fair = shuffle(pool, random).filter((e) => players.some((p) => canKnow(p, e)));
	const rest = shuffle(pool, random)
		.filter((e) => !fair.includes(e))
		.sort((a, b) => a.tier - b.tier);
	return [...fair, ...rest].slice(0, rounds).sort((a, b) => a.tier - b.tier);
}

/** Clichés for a game: about the players' cantons first, then those anyone can answer, then the rest. */
export function orderCliches(cliches: Cliche[], players: Who[], random: () => number): Cliche[] {
	const home = new Set(players.map((p) => p.canton).filter((c) => c !== null));
	const rank = (c: Cliche) => (c.canton && home.has(c.canton) ? 0 : c.outsider ? 1 : 2);
	return shuffle(cliches, random).sort((a, b) => rank(a) - rank(b));
}

/** From the place (0), speaks its language (1), or neither (2). */
export function placeFit(player: Who, place: Place): 0 | 1 | 2 {
	if (player.canton === place.canton) return 0;
	return languagesOf(player).has(place.language) ? 1 : 2;
}

/** A vote needs two options besides Apertus's. */
export const MIN_WRITERS = 2;

/**
 * Writers for a place: locals first, then speakers of its language. The others
 * vote, unless too few are left to make a vote.
 */
export function writersFor(players: GamePlayer[], place: Place, round: number): string[] {
	const writers: string[] = [];
	for (const fit of [0, 1]) {
		const group = players.filter((p) => placeFit(p, place) === fit);
		writers.push(...pickWriters(group, round, MAX_WRITERS - writers.length));
	}
	const others = players.filter((p) => placeFit(p, place) === 2);
	writers.push(...pickWriters(others, round, Math.min(others.length, Math.max(0, MIN_WRITERS - writers.length))));
	return writers;
}
