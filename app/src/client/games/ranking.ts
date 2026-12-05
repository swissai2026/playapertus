import type { Board, PlayerView, Standing } from "../../shared/protocol";

/** Id of Apertus on a scoreboard or podium. */
export const APERTUS_ID = "apertus";

/** One line of a scoreboard: the score before and after the round, and the place before and after it. */
export interface Entry {
	id: string;
	name: string;
	bot: boolean;
	score: number;
	before: number;
	gain: number;
	streak: number;
	place: number;
	was: number;
}

/** Equal scores share a place (1, 2, 2, 4). */
export function placeOf(score: number, scores: number[]): number {
	return 1 + scores.filter((s) => s > score).length;
}

/** Best first; equal scores keep the order they came in. */
const byScore = <T extends { score: number }>(rows: T[]) => [...rows].sort((a, b) => b.score - a.score);

/** Everyone on the board, with Apertus, in the order after the round. Ties keep seating order, Apertus last. */
export function entries(players: PlayerView[], board: Board, apertusName: string): Entry[] {
	const rows = [
		...players
			.filter((p) => p.connected || p.score > 0)
			.map((p) => ({ id: p.id, name: p.name, bot: false, score: p.score, gain: board.gains[p.id] ?? 0, streak: p.streak })),
		{ id: APERTUS_ID, name: apertusName, bot: true, score: board.apertus.score, gain: board.apertus.gain, streak: 0 },
	];
	const after = rows.map((r) => r.score);
	const before = rows.map((r) => r.score - r.gain);
	return byScore(
		rows.map((r) => ({ ...r, before: r.score - r.gain, place: placeOf(r.score, after), was: placeOf(r.score - r.gain, before) })),
	);
}

/** The same rows in the order before the round. */
export function beforeOrder(rows: Entry[]): Entry[] {
	return [...rows].sort((a, b) => b.before - a.before);
}

export type Callout =
	| { kind: "lead"; id: string }
	| { kind: "pass"; id: string; other: string }
	| { kind: "jump"; id: string; from: number; to: number }
	| { kind: "streak"; id: string; n: number }
	| { kind: "best"; id: string; gain: number };

/** The streak that earns a callout; a shorter one only shows its marker. */
export const STREAK_CALL = 3;

/**
 * The headlines of a round: the biggest move on the board, and the longest streak. At most one of each,
 * never both about the same player. A round without a move names whoever gained the most.
 */
export function callouts(rows: Entry[]): Callout[] {
	const out: Callout[] = [];
	const leaders = rows.filter((r) => r.place === 1).length;
	const movers = rows
		.filter((r) => r.place < r.was)
		.map((r) => {
			const passed = rows.filter((o) => o.id !== r.id && o.before > r.before && o.score < r.score);
			const lead = r.place === 1 && leaders === 1;
			// Taking the lead beats everything; then the size of the climb; passing Apertus is worth more than passing a friend.
			const rank = (lead ? 100 : 0) + (r.was - r.place) * 10 + (passed.some((o) => o.bot) ? 15 : 0) + (r.bot ? 0 : 1);
			return { r, passed, lead, rank };
		})
		.sort((a, b) => b.rank - a.rank);
	const top = movers[0];
	if (top) {
		const { r, passed, lead } = top;
		if (lead) out.push({ kind: "lead", id: r.id });
		else if (passed.length === 1) out.push({ kind: "pass", id: r.id, other: (passed[0] as Entry).id });
		else if (passed.length > 1) out.push({ kind: "jump", id: r.id, from: r.was, to: r.place });
		else out.push({ kind: "best", id: r.id, gain: r.gain });
	}
	const streaker = rows
		.filter((r) => r.streak >= STREAK_CALL && r.id !== out[0]?.id)
		.sort((a, b) => b.streak - a.streak || b.score - a.score)[0];
	if (streaker) out.push({ kind: "streak", id: streaker.id, n: streaker.streak });
	if (out.length === 0) {
		const best = rows.filter((r) => !r.bot && r.gain > 0).sort((a, b) => b.gain - a.gain)[0];
		if (best) out.push({ kind: "best", id: best.id, gain: best.gain });
	}
	return out;
}

/** Who is just ahead of a player and who just behind, by score; players level with them are neither. */
export function neighbours(rows: Entry[], id: string): { above: Entry | null; below: Entry | null } {
	const me = rows.find((r) => r.id === id);
	if (!me) return { above: null, below: null };
	return { above: rows.filter((r) => r.score > me.score).at(-1) ?? null, below: rows.find((r) => r.score < me.score) ?? null };
}

/** A line of the final standings, Apertus included. */
export interface Final {
	id: string;
	name: string;
	bot: boolean;
	score: number;
	place: number;
	/** Shares the place with someone else. */
	tied: boolean;
}

/** The final standings with Apertus among them, best first; equal scores share a place. */
export function finals(standings: Standing[], apertusScore: number, apertusName: string): Final[] {
	const rows = byScore([
		...standings.map((s) => ({ ...s, bot: false })),
		{ id: APERTUS_ID, name: apertusName, score: apertusScore, bot: true },
	]);
	const scores = rows.map((r) => r.score);
	return rows.map((r) => ({ ...r, place: placeOf(r.score, scores), tied: scores.filter((s) => s === r.score).length > 1 }));
}

/** The podium's steps, first to third: everyone on each place. A place lost to a tie stays empty. */
export function steps(rows: Final[]): { place: 1 | 2 | 3; rows: Final[] }[] {
	return ([1, 2, 3] as const).map((place) => ({ place, rows: rows.filter((r) => r.place === place) }));
}
