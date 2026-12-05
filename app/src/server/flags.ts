import type { FlagReason } from "../shared/evidence";
import type { FlagView } from "../shared/protocol";

/** What a player said about one reveal. */
export interface Mark {
	reason: FlagReason | null;
	note: string;
}

/** The flags on the reveal that is on screen, kept in the room so they survive a restart. */
export interface FlagState {
	evidence: string;
	marks: Record<string, Mark>;
}

export const openFlags = (evidence: string): FlagState => ({ evidence, marks: {} });

/** Set a player's mark; the note is kept only while the player shares, as answers are. */
export function setMark(state: FlagState, player: string, input: Mark, share: boolean): Mark {
	const mark = { reason: input.reason, note: share ? input.note : "" };
	state.marks[player] = mark;
	return mark;
}

export function clearMark(state: FlagState, player: string) {
	delete state.marks[player];
}

/** Counts only: nobody sees who flagged. */
export function flagView(state: FlagState | undefined, viewer: string | null): FlagView | null {
	if (!state) return null;
	return { evidence: state.evidence, count: Object.keys(state.marks).length, mine: viewer ? (state.marks[viewer] ?? null) : null };
}

export async function saveFlag(d1: D1Database, evidenceId: string, playerId: string, mark: Mark, at: number) {
	await d1
		.prepare(
			`INSERT INTO flags (evidence_id, player_id, verdict, reason, note, created_at) VALUES (?, ?, 'wrong', ?, ?, ?)
			 ON CONFLICT (evidence_id, player_id) DO UPDATE SET reason = excluded.reason, note = excluded.note`,
		)
		.bind(evidenceId, playerId, mark.reason, mark.note || null, at)
		.run();
}

export async function dropFlag(d1: D1Database, evidenceId: string, playerId: string) {
	await d1.prepare("DELETE FROM flags WHERE evidence_id = ? AND player_id = ?").bind(evidenceId, playerId).run();
}
