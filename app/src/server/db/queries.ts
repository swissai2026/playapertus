import type { AtlasData, EvidencePage, EvidenceQuery, EvidenceStory, InferenceStats, Lens, MeData } from "../../shared/api";

async function all<T>(d1: D1Database, query: string, ...params: unknown[]): Promise<T[]> {
	const { results } = await d1
		.prepare(query)
		.bind(...params)
		.all<T>();
	return results;
}

const STORY = `id, game, canton, language, topic, prompt, model_output AS modelOutput, outcome, reason, score, reactions,
	created_at AS createdAt, detail`;

type StoryRow = Omit<EvidenceStory, "detail"> & { detail: string };

function story(row: StoryRow): EvidenceStory {
	return { ...row, detail: JSON.parse(row.detail) as Record<string, unknown> };
}

export async function atlas(d1: D1Database): Promise<AtlasData> {
	const [
		totals,
		byCanton,
		byTopic,
		lenses,
		lensSlips,
		byReason,
		byLanguage,
		byModel,
		timeline,
		slips,
		nailed,
		contributors,
		cantonTopic,
		inference,
	] = await Promise.all([
		all<AtlasData["totals"]>(
			d1,
			`SELECT COUNT(*) AS rounds, COALESCE(AVG(score), 0) AS score,
				 (SELECT COUNT(*) FROM players) AS players,
				 (SELECT COUNT(*) FROM answers) AS answers,
				 COUNT(DISTINCT canton) AS cantons, COUNT(DISTINCT language) AS languages
				 FROM evidence`,
		),
		all<AtlasData["byCanton"][number]>(
			d1,
			"SELECT canton, COUNT(*) AS n, AVG(score) AS score FROM evidence WHERE canton IS NOT NULL GROUP BY canton",
		),
		all<AtlasData["byTopic"][number]>(d1, "SELECT topic, COUNT(*) AS n, AVG(score) AS score FROM evidence GROUP BY topic"),
		all<Omit<Lens, "slip">>(
			d1,
			`SELECT game, COUNT(*) AS n, AVG(score) AS score,
				 AVG(CASE WHEN game = 'wherefrom' THEN json_extract(detail, '$.km') END) AS km
				 FROM evidence GROUP BY game`,
		),
		all<StoryRow>(
			d1,
			`SELECT ${STORY} FROM (
				   SELECT *, ROW_NUMBER() OVER (PARTITION BY game ORDER BY score, reactions DESC, created_at DESC) AS rank
				   FROM evidence WHERE score < 0.5
				 ) WHERE rank = 1`,
		),
		all<AtlasData["byReason"][number]>(
			d1,
			"SELECT reason, COUNT(*) AS n FROM evidence WHERE reason IS NOT NULL AND reason != 'none' GROUP BY reason ORDER BY n DESC",
		),
		all<AtlasData["byLanguage"][number]>(
			d1,
			"SELECT language, COUNT(*) AS n, AVG(score) AS score FROM evidence GROUP BY language ORDER BY n DESC",
		),
		all<AtlasData["byModel"][number]>(
			d1,
			"SELECT model, COUNT(*) AS n, AVG(score) AS score, MIN(created_at) AS first FROM evidence GROUP BY model ORDER BY first",
		),
		all<AtlasData["timeline"][number]>(
			d1,
			`SELECT (created_at / 3600000) * 3600000 AS t, COUNT(*) AS n, AVG(score) AS score
				 FROM evidence GROUP BY t ORDER BY t`,
		),
		all<StoryRow>(d1, `SELECT ${STORY} FROM evidence WHERE score < 0.5 ORDER BY reactions DESC, created_at DESC LIMIT 18`),
		all<StoryRow>(d1, `SELECT ${STORY} FROM evidence WHERE score >= 0.8 ORDER BY reactions DESC, created_at DESC LIMIT 9`),
		all<AtlasData["contributors"][number]>(d1, "SELECT canton, COUNT(*) AS n FROM players WHERE canton IS NOT NULL GROUP BY canton"),
		all<AtlasData["cantonTopic"][number]>(
			d1,
			"SELECT canton, topic, COUNT(*) AS n, AVG(score) AS score FROM evidence WHERE canton IS NOT NULL GROUP BY canton, topic",
		),
		inferenceStats(d1),
	]);
	const slipOf = new Map(lensSlips.map((row) => [row.game, story(row)]));
	return {
		totals: totals[0] ?? { rounds: 0, score: 0, players: 0, answers: 0, cantons: 0, languages: 0 },
		byCanton,
		byTopic,
		lenses: lenses.map((l) => ({ ...l, slip: slipOf.get(l.game) ?? null })),
		byReason,
		byLanguage,
		byModel,
		timeline,
		slips: slips.map(story),
		nailed: nailed.map(story),
		contributors,
		cantonTopic,
		inference,
	};
}

async function inferenceStats(d1: D1Database): Promise<InferenceStats> {
	const [totals, latencies, byPurpose, byModel] = await Promise.all([
		all<Omit<InferenceStats, "p50Latency" | "p95Latency" | "byPurpose" | "byModel">>(
			d1,
			`SELECT COUNT(*) AS calls, SUM(CASE WHEN ok = 0 THEN 1 ELSE 0 END) AS failed,
			 COALESCE(SUM(prompt_tokens), 0) AS promptTokens, COALESCE(SUM(completion_tokens), 0) AS completionTokens,
			 COALESCE(SUM(reasoning_tokens), 0) AS reasoningTokens, COALESCE(SUM(cached_tokens), 0) AS cachedTokens,
			 COALESCE(AVG(latency_ms), 0) AS avgLatency, COALESCE(SUM(attempts - 1), 0) AS retries FROM calls`,
		),
		all<{ latency: number }>(d1, "SELECT latency_ms AS latency FROM calls WHERE ok = 1 ORDER BY latency_ms"),
		all<InferenceStats["byPurpose"][number]>(
			d1,
			`SELECT purpose, COUNT(*) AS n, AVG(latency_ms) AS avgLatency, SUM(completion_tokens) AS completionTokens
			 FROM calls GROUP BY purpose ORDER BY n DESC`,
		),
		all<InferenceStats["byModel"][number]>(d1, "SELECT model, COUNT(*) AS n FROM calls GROUP BY model ORDER BY n DESC"),
	]);
	const quantile = (q: number) => latencies[Math.min(latencies.length - 1, Math.floor(q * latencies.length))]?.latency ?? 0;
	const base = totals[0] ?? {
		calls: 0,
		failed: 0,
		promptTokens: 0,
		completionTokens: 0,
		reasoningTokens: 0,
		cachedTokens: 0,
		avgLatency: 0,
		retries: 0,
	};
	return { ...base, p50Latency: quantile(0.5), p95Latency: quantile(0.95), byPurpose, byModel };
}

const PAGE = 20;

export async function evidencePage(d1: D1Database, q: EvidenceQuery): Promise<EvidencePage> {
	const where: string[] = [];
	const params: unknown[] = [];
	for (const key of ["game", "canton", "language", "outcome", "source"] as const) {
		const value = q[key];
		if (value) {
			where.push(`${key} = ?`);
			params.push(value);
		}
	}
	const clause = where.length ? `WHERE ${where.join(" AND ")}` : "";
	const [rows, count] = await Promise.all([
		all<EvidencePage["rows"][number] & { detail: string }>(
			d1,
			`SELECT id, game, canton, language, topic, prompt, model_output AS modelOutput, outcome, reason, score, reactions,
			 created_at AS createdAt, model, source, detail FROM evidence ${clause} ORDER BY created_at DESC LIMIT ${PAGE} OFFSET ?`,
			...params,
			Math.max(0, q.offset ?? 0),
		),
		all<{ total: number }>(d1, `SELECT COUNT(*) AS total FROM evidence ${clause}`, ...params),
	]);
	return {
		rows: rows.map((r) => ({ ...r, detail: JSON.parse(r.detail as unknown as string) as Record<string, unknown> })),
		total: count[0]?.total ?? 0,
	};
}

/** The whole public dataset: evidence plus consented answers, without player ids. */
export async function dataset(d1: D1Database) {
	const [evidence, answers] = await Promise.all([
		all(
			d1,
			`SELECT id, game, round, created_at AS createdAt, model, language, canton, topic, prompt, model_output AS modelOutput,
			 score, outcome, reason, detail, reactions, source FROM evidence ORDER BY created_at`,
		),
		all(d1, "SELECT evidence_id AS evidenceId, text, language, canton, votes, created_at AS createdAt FROM answers ORDER BY created_at"),
	]);
	return {
		licence: "CC BY 4.0",
		generatedAt: Date.now(),
		description:
			"Rounds of party games where players caught (or did not catch) the Apertus model. score: 0 = exposed, 1 = passed as human / right.",
		evidence,
		answers,
	};
}

/** Everything stored about one player, for export. */
export async function exportPlayer(d1: D1Database, playerId: string) {
	const [profile, contributions, answers] = await Promise.all([
		all(d1, "SELECT * FROM players WHERE id = ?", playerId),
		all(d1, "SELECT * FROM contributions WHERE player_id = ?", playerId),
		all(d1, "SELECT * FROM answers WHERE player_id = ?", playerId),
	]);
	return { exportedAt: Date.now(), profile: profile[0] ?? null, contributions, answers };
}

/** Remove a player and everything linked to them. Evidence rows stay: they hold no personal data. */
export async function deletePlayer(d1: D1Database, playerId: string) {
	await d1.batch([
		d1.prepare("DELETE FROM answers WHERE player_id = ?").bind(playerId),
		d1.prepare("DELETE FROM contributions WHERE player_id = ?").bind(playerId),
		d1.prepare("DELETE FROM players WHERE id = ?").bind(playerId),
	]);
}

export async function me(d1: D1Database, playerId: string): Promise<MeData | null> {
	const profile = await d1
		.prepare("SELECT id, name, canton, locale, share, created_at AS createdAt FROM players WHERE id = ?")
		.bind(playerId)
		.first<MeData["profile"]>();
	if (!profile) return null;
	const [totals, byGame, byDay, cantons, recent, sharedAnswers, rank] = await Promise.all([
		all<MeData["totals"]>(
			d1,
			`SELECT COUNT(DISTINCT evidence_id) AS rounds, COALESCE(SUM(points), 0) AS points,
			 SUM(CASE WHEN correct = 1 THEN 1 ELSE 0 END) AS correct,
			 SUM(CASE WHEN correct IS NOT NULL THEN 1 ELSE 0 END) AS judged
			 FROM contributions WHERE player_id = ?`,
			playerId,
		),
		all<MeData["byGame"][number]>(
			d1,
			`SELECT e.game, COUNT(*) AS n, SUM(c.points) AS points,
			 SUM(CASE WHEN c.correct = 1 THEN 1 ELSE 0 END) AS correct
			 FROM contributions c JOIN evidence e ON e.id = c.evidence_id WHERE c.player_id = ? GROUP BY e.game`,
			playerId,
		),
		all<MeData["byDay"][number]>(
			d1,
			`SELECT (created_at / 86400000) * 86400000 AS t, COUNT(DISTINCT evidence_id) AS n, SUM(points) AS points
			 FROM contributions WHERE player_id = ? GROUP BY t ORDER BY t`,
			playerId,
		),
		all<MeData["cantons"][number]>(
			d1,
			`SELECT e.canton, COUNT(DISTINCT e.id) AS n, AVG(e.score) AS score
			 FROM contributions c JOIN evidence e ON e.id = c.evidence_id
			 WHERE c.player_id = ? AND e.canton IS NOT NULL GROUP BY e.canton`,
			playerId,
		),
		all<StoryRow & { roles: string; points: number; correct: number | null }>(
			d1,
			`SELECT e.id, e.game, e.canton, e.language, e.topic, e.prompt, e.model_output AS modelOutput, e.outcome, e.reason,
				 e.score, e.reactions, e.created_at AS createdAt, e.detail,
				 GROUP_CONCAT(c.role) AS roles, SUM(c.points) AS points, MAX(c.correct) AS correct
				 FROM contributions c JOIN evidence e ON e.id = c.evidence_id
				 WHERE c.player_id = ? GROUP BY e.id ORDER BY e.created_at DESC LIMIT 12`,
			playerId,
		),
		all<MeData["answers"][number]>(
			d1,
			`SELECT a.id, a.text, a.votes, e.game, e.prompt, a.created_at AS createdAt
			 FROM answers a JOIN evidence e ON e.id = a.evidence_id WHERE a.player_id = ? ORDER BY a.created_at DESC LIMIT 30`,
			playerId,
		),
		all<{ better: number; total: number }>(
			d1,
			`WITH totals AS (SELECT player_id, SUM(points) AS p FROM contributions GROUP BY player_id)
			 SELECT (SELECT COUNT(*) FROM totals WHERE p > COALESCE((SELECT p FROM totals WHERE player_id = ?), 0)) AS better,
			 (SELECT COUNT(*) FROM totals) AS total`,
			playerId,
		),
	]);
	return {
		profile,
		totals: totals[0] ?? { rounds: 0, points: 0, correct: 0, judged: 0 },
		byGame,
		byDay,
		cantons,
		recent: recent.map((r) => ({ ...story(r), roles: r.roles.split(","), points: r.points, correct: r.correct })),
		answers: sharedAnswers,
		rank: rank[0] ?? { better: 0, total: 0 },
	};
}

export async function forgetAnswers(d1: D1Database, playerId: string) {
	await d1.prepare("DELETE FROM answers WHERE player_id = ?").bind(playerId).run();
}
