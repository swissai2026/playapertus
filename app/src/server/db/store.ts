import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import type { Source } from "../../shared/api";
import type { Evidence } from "../../shared/evidence";
import type { Profile } from "../../shared/protocol";
import type { CallRecord } from "../apertus";
import type { EvidencePatch } from "../engine";
import { answers, calls, challenges, contributions, evidence, games, passkeys, players, sessions } from "./schema";

export function db(d1: D1Database) {
	return drizzle(d1, { schema: { players, games, evidence, contributions, answers, calls, sessions, passkeys, challenges } });
}

export async function upsertPlayer(d1: D1Database, player: Profile & { id: string }) {
	const now = Date.now();
	await db(d1)
		.insert(players)
		.values({
			id: player.id,
			name: player.name,
			canton: player.canton,
			locale: player.locale,
			languages: player.languages,
			share: player.share,
			createdAt: now,
			lastSeen: now,
		})
		.onConflictDoUpdate({
			target: players.id,
			set: {
				name: player.name,
				canton: player.canton,
				locale: player.locale,
				languages: player.languages,
				share: player.share,
				lastSeen: now,
			},
		});
}

/** Store one round's evidence with its contributions and consented answers. */
export async function recordEvidence(
	d1: D1Database,
	e: Evidence,
	gameId: string,
	profileOf: (playerId: string) => { canton: Profile["canton"]; locale: string } | undefined,
	source: Source = "play",
) {
	const d = db(d1);
	const statements = [
		d.insert(evidence).values({
			id: e.id,
			gameId,
			game: e.game,
			party: e.party,
			round: e.round,
			createdAt: e.createdAt,
			model: e.model,
			language: e.language,
			canton: e.canton,
			item: e.item,
			level: e.level,
			topic: e.topic,
			prompt: e.prompt,
			modelOutput: e.modelOutput,
			score: e.score,
			outcome: e.outcome,
			reason: e.reason,
			detail: e.detail,
			source,
		}),
		...e.contributions.map((c) =>
			d
				.insert(contributions)
				.values({ evidenceId: e.id, playerId: c.playerId, role: c.role, points: c.points, correct: c.correct, createdAt: e.createdAt })
				.onConflictDoNothing(),
		),
		...e.answers.map((a) =>
			d.insert(answers).values({
				id: crypto.randomUUID(),
				evidenceId: e.id,
				playerId: a.playerId,
				text: a.text,
				language: profileOf(a.playerId)?.locale ?? e.language,
				canton: profileOf(a.playerId)?.canton ?? null,
				votes: a.votes,
				createdAt: e.createdAt,
			}),
		),
	];
	const [first, ...rest] = statements;
	if (first) await d.batch([first, ...rest]);
}

/** Add what was learned after the fact (e.g. the analysis of a failure). `detail` is merged. */
export async function amendEvidence(d1: D1Database, id: string, patch: EvidencePatch) {
	if (patch.reason === undefined && !patch.detail) return;
	await db(d1)
		.update(evidence)
		.set({
			...(patch.reason !== undefined && { reason: patch.reason }),
			...(patch.detail && { detail: sql`json_patch(${evidence.detail}, ${JSON.stringify(patch.detail)})` }),
		})
		.where(eq(evidence.id, id));
}

export async function recordCall(
	d1: D1Database,
	call: CallRecord,
	where: { party: string | null; game: string | null },
	source: Source = "play",
) {
	await db(d1)
		.insert(calls)
		.values({ ...call, party: where.party, game: where.game, source });
}

export async function recordGame(d1: D1Database, game: typeof games.$inferInsert) {
	await db(d1).insert(games).values(game).onConflictDoNothing();
}
