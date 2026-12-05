import { and, eq, sql } from "drizzle-orm";
import {
	DAILY_KINDS,
	type DailyKind,
	type DailyPuzzle,
	type DailyResult,
	type DailyState,
	dayNumber,
	kindOf,
	lineUp,
	pickDaily,
	streakOf,
	weekOf,
} from "../shared/daily";
import type { EvidenceDetails } from "../shared/evidence";
import { answers, dailyAnswers, dailyPuzzles, evidence } from "./db/schema";
import { db } from "./db/store";

/** The text that is real in a round: Apertus' message, or the true meaning of the word. */
function realText(kind: DailyKind, row: typeof evidence.$inferSelect): string {
	return kind === "impostor" ? row.modelOutput : (row.detail as EvidenceDetails["bluff"]).meaning;
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Rounds real people played, with enough of their answers to make decoys for the real text. */
async function candidates(d1: D1Database, kind: DailyKind): Promise<string[]> {
	const real = kind === "impostor" ? "e.model_output" : "json_extract(e.detail, '$.meaning')";
	const { results } = await d1
		.prepare(
			`SELECT e.id FROM evidence e WHERE e.game = ? AND e.source = 'play' AND ${real} <> ''
			 AND (SELECT COUNT(DISTINCT lower(trim(a.text))) FROM answers a
			      WHERE a.evidence_id = e.id AND lower(trim(a.text)) <> lower(trim(${real}))) >= 2`,
		)
		.bind(kind)
		.all<{ id: string }>();
	return results.map((r) => r.id);
}

async function createPuzzle(d1: D1Database, day: string, now: number) {
	const first = kindOf(day);
	for (const kind of [first, ...DAILY_KINDS.filter((k) => k !== first)]) {
		const id = pickDaily(day, await candidates(d1, kind));
		if (!id) continue;
		const row = await db(d1).select().from(evidence).where(eq(evidence.id, id)).get();
		if (!row) continue;
		const real = realText(kind, row);
		const texts = await db(d1).select({ text: answers.text }).from(answers).where(eq(answers.evidenceId, id));
		const { options, answer } = lineUp(
			day,
			real,
			texts.map((t) => t.text.trim()).filter((t) => !same(t, real)),
		);
		await db(d1).insert(dailyPuzzles).values({ day, kind, evidenceId: id, options, answer, createdAt: now }).onConflictDoNothing();
		return;
	}
}

async function puzzleRow(d1: D1Database, day: string, now: number) {
	const read = () =>
		db(d1)
			.select({ puzzle: dailyPuzzles, evidence })
			.from(dailyPuzzles)
			.innerJoin(evidence, eq(evidence.id, dailyPuzzles.evidenceId))
			.where(eq(dailyPuzzles.day, day))
			.get();
	const stored = await read();
	if (stored) return stored;
	await createPuzzle(d1, day, now);
	return (await read()) ?? null;
}

function publicPuzzle({ puzzle, evidence: e }: NonNullable<Awaited<ReturnType<typeof puzzleRow>>>): DailyPuzzle {
	const kind = puzzle.kind as DailyKind;
	const place = kind === "impostor" ? (e.detail as EvidenceDetails["impostor"]).town : (e.detail as EvidenceDetails["bluff"]).variety;
	return {
		day: puzzle.day,
		number: dayNumber(puzzle.day),
		kind,
		prompt: e.prompt,
		place,
		canton: e.canton as DailyPuzzle["canton"],
		options: puzzle.options,
	};
}

async function played(d1: D1Database, player: string) {
	return db(d1)
		.select({ day: dailyAnswers.day, correct: dailyAnswers.correct })
		.from(dailyAnswers)
		.where(eq(dailyAnswers.playerId, player));
}

async function resultOf(
	d1: D1Database,
	row: NonNullable<Awaited<ReturnType<typeof puzzleRow>>>,
	player: string,
	choice: string,
): Promise<DailyResult> {
	const day = row.puzzle.day;
	const [tally, history] = await Promise.all([
		db(d1)
			.select({ choice: dailyAnswers.choice, n: sql<number>`COUNT(*)` })
			.from(dailyAnswers)
			.where(eq(dailyAnswers.day, day))
			.groupBy(dailyAnswers.choice),
		played(d1, player),
	]);
	const counts = Object.fromEntries(row.puzzle.options.map((o) => [o.key, 0]));
	for (const t of tally) counts[t.choice] = t.n;
	const comment = (row.evidence.detail as Partial<EvidenceDetails["impostor"]>).comment ?? null;
	return {
		choice,
		answer: row.puzzle.answer,
		correct: choice === row.puzzle.answer,
		counts,
		total: tally.reduce((sum, t) => sum + t.n, 0),
		best: streakOf(
			history.map((h) => h.day),
			day,
		).best,
		week: weekOf(new Map(history.map((h) => [h.day, h.correct])), day),
		model: row.evidence.model,
		comment: row.puzzle.kind === "impostor" ? comment : null,
	};
}

/** Today's puzzle for a player, with their result if they already answered. Null when there is not enough evidence yet. */
export async function dailyState(d1: D1Database, player: string, day: string, now: number): Promise<DailyState | null> {
	const row = await puzzleRow(d1, day, now);
	if (!row) return null;
	const [mine, history] = await Promise.all([
		db(d1)
			.select({ choice: dailyAnswers.choice })
			.from(dailyAnswers)
			.where(and(eq(dailyAnswers.day, day), eq(dailyAnswers.playerId, player)))
			.get(),
		played(d1, player),
	]);
	return {
		puzzle: publicPuzzle(row),
		streak: streakOf(
			history.map((h) => h.day),
			day,
		).streak,
		result: mine ? await resultOf(d1, row, player, mine.choice) : null,
	};
}

/** Record a player's first answer of the day; a second one changes nothing. Null for an unknown option. */
export async function answerDaily(d1: D1Database, player: string, day: string, choice: string, now: number): Promise<DailyState | null> {
	const row = await puzzleRow(d1, day, now);
	if (!row?.puzzle.options.some((o) => o.key === choice)) return null;
	await db(d1)
		.insert(dailyAnswers)
		.values({ day, playerId: player, choice, correct: choice === row.puzzle.answer, createdAt: now })
		.onConflictDoNothing();
	return dailyState(d1, player, day, now);
}
