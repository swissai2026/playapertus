import type {
	AtlasData,
	AtlasFilter,
	EvidenceCard,
	EvidencePage,
	EvidenceQuery,
	EvidenceStory,
	Hunter,
	InferenceStats,
	Leaderboard,
	Lens,
	MeData,
	PublicProfile,
	Scope,
} from "../../shared/api";
import { HANDLE_HOLD_MS } from "../../shared/handle";
import { ROUND_LEVELS } from "../../shared/levels";
import { isModel } from "../../shared/models";
import { SEED_SOURCES } from "../content";

async function all<T>(d1: D1Database, query: string, ...params: unknown[]): Promise<T[]> {
	const { results } = await d1
		.prepare(query)
		.bind(...params)
		.all<T>();
	return results;
}

/** Reports from this many people hide a name from public pages until someone reviews it. */
const REPORTS_TO_HIDE = 3;
const UNREPORTED = `p.handle NOT IN (SELECT handle FROM reports GROUP BY handle HAVING COUNT(*) >= ${REPORTS_TO_HIDE})`;

const STORY = `id, game, canton, language, topic, prompt, model_output AS modelOutput, outcome, reason, score, reactions,
	created_at AS createdAt, detail,
	(SELECT COUNT(*) FROM flags WHERE flags.evidence_id = id) AS flags`;

type StoryRow = Omit<EvidenceStory, "detail"> & { detail: string };

/** Rows hold the detail their game wrote, as JSON. */
function story(row: StoryRow): EvidenceStory {
	return { ...row, detail: JSON.parse(row.detail) } as EvidenceStory;
}

/** Rows that are Apertus results: a trap is a claim the game wrote, so it says nothing about what Apertus gets wrong. */
const NOT_TRAP = "COALESCE(json_extract(detail, '$.trap'), 0) = 0";

/** The ids of the rounds that count as Apertus results. */
const REAL_ROUNDS = `(SELECT id FROM evidence WHERE ${NOT_TRAP})`;

/** SQL list of the sources a scope counts. */
function sources(scope: Scope): string {
	return scope === "all" ? "('play', 'sim')" : `('${scope}')`;
}

/** Rounds real players have played, for the live counter on the home page. */
export async function realRounds(d1: D1Database): Promise<number> {
	const row = await d1.prepare(`SELECT COUNT(*) AS n FROM evidence WHERE source = 'play' AND ${NOT_TRAP}`).first<{ n: number }>();
	return row?.n ?? 0;
}

/** Both filters are whitelisted before they reach the SQL: a level is one of three words, a model one of the known ids. */
export async function atlas(d1: D1Database, scope: Scope, filter: AtlasFilter = {}): Promise<AtlasData> {
	const src = sources(scope);
	const level = filter.level && (ROUND_LEVELS as readonly string[]).includes(filter.level) ? filter.level : null;
	const model = filter.model && isModel(filter.model) ? filter.model : null;
	const base = `source IN ${src} AND ${NOT_TRAP}`;
	const withModel = model ? `${base} AND model = '${model}'` : base;
	const chosen = level ? `${withModel} AND level = '${level}'` : withModel;
	const evidence = `(SELECT * FROM evidence WHERE ${chosen}) AS evidence`;
	const players = `(SELECT * FROM players WHERE source IN ${src}) AS players`;
	const [
		totals,
		byCanton,
		byTopic,
		lenses,
		lensSlips,
		byReason,
		byLanguage,
		byModel,
		byLevel,
		compare,
		timeline,
		slips,
		nailed,
		contributors,
		cantonTopic,
		placements,
		inference,
		simulated,
	] = await Promise.all([
		all<AtlasData["totals"]>(
			d1,
			`SELECT COUNT(*) AS rounds, COALESCE(AVG(score), 0) AS score,
				 ${
						level || model
							? `(SELECT COUNT(DISTINCT player_id) FROM contributions WHERE evidence_id IN (SELECT id FROM evidence WHERE ${chosen}))`
							: `(SELECT COUNT(*) FROM players WHERE source IN ${src})`
					} AS players,
				 (SELECT COUNT(*) FROM answers WHERE evidence_id IN (SELECT id FROM evidence WHERE ${chosen})) AS answers,
				 COUNT(DISTINCT canton) AS cantons, COUNT(DISTINCT language) AS languages
				 FROM ${evidence}`,
		),
		all<AtlasData["byCanton"][number]>(
			d1,
			`SELECT canton, COUNT(*) AS n, AVG(score) AS score FROM ${evidence} WHERE canton IS NOT NULL GROUP BY canton`,
		),
		all<AtlasData["byTopic"][number]>(d1, `SELECT topic, COUNT(*) AS n, AVG(score) AS score FROM ${evidence} GROUP BY topic`),
		all<Omit<Lens, "slip">>(
			d1,
			`SELECT game, COUNT(*) AS n, AVG(score) AS score,
				 AVG(CASE WHEN game = 'wherefrom' THEN json_extract(detail, '$.km') END) AS km
				 FROM ${evidence} GROUP BY game`,
		),
		all<StoryRow>(
			d1,
			`SELECT ${STORY} FROM (
				   SELECT *, ROW_NUMBER() OVER (PARTITION BY game ORDER BY score, reactions DESC, created_at DESC) AS rank
				   FROM ${evidence} WHERE score < 0.5
				 ) WHERE rank = 1`,
		),
		all<AtlasData["byReason"][number]>(
			d1,
			`SELECT reason, COUNT(*) AS n FROM ${evidence} WHERE reason IS NOT NULL AND reason != 'none' GROUP BY reason ORDER BY n DESC`,
		),
		all<AtlasData["byLanguage"][number]>(
			d1,
			`SELECT language, COUNT(*) AS n, AVG(score) AS score FROM ${evidence} GROUP BY language ORDER BY n DESC`,
		),
		all<AtlasData["byModel"][number]>(
			d1,
			`SELECT model, COUNT(*) AS n, AVG(score) AS score, MIN(created_at) AS first FROM ${evidence} GROUP BY model ORDER BY first`,
		),
		all<AtlasData["byLevel"][number]>(d1, `SELECT level, COUNT(*) AS n, AVG(score) AS score FROM evidence WHERE ${base} GROUP BY level`),
		all<AtlasData["compare"][number]>(
			d1,
			`SELECT model, level, COUNT(*) AS n, AVG(score) AS score, MIN(created_at) AS first FROM evidence WHERE ${base}
			 GROUP BY model, level ORDER BY first`,
		),
		all<AtlasData["timeline"][number]>(
			d1,
			`SELECT (created_at / 3600000) * 3600000 AS t, COUNT(*) AS n, AVG(score) AS score
				 FROM ${evidence} GROUP BY t ORDER BY t`,
		),
		all<StoryRow>(d1, `SELECT ${STORY} FROM ${evidence} WHERE score < 0.5 ORDER BY reactions DESC, created_at DESC LIMIT 18`),
		all<StoryRow>(d1, `SELECT ${STORY} FROM ${evidence} WHERE score >= 0.8 ORDER BY reactions DESC, created_at DESC LIMIT 9`),
		all<AtlasData["contributors"][number]>(
			d1,
			`SELECT canton, COUNT(*) AS n FROM ${players} WHERE canton IS NOT NULL${
				level || model
					? ` AND id IN (SELECT player_id FROM contributions WHERE evidence_id IN (SELECT id FROM evidence WHERE ${chosen}))`
					: ""
			} GROUP BY canton`,
		),
		all<AtlasData["cantonTopic"][number]>(
			d1,
			`SELECT canton, topic, COUNT(*) AS n, AVG(score) AS score FROM ${evidence} WHERE canton IS NOT NULL GROUP BY canton, topic`,
		),
		all<AtlasData["placements"][number]>(
			d1,
			`SELECT canton AS "from", json_extract(detail, '$.guess') AS "to", COUNT(*) AS n FROM ${evidence}
			 WHERE game = 'wherefrom' AND canton IS NOT NULL AND json_extract(detail, '$.guess') IS NOT NULL
			 GROUP BY 1, 2 ORDER BY n DESC`,
		),
		inferenceStats(d1, scope),
		all<{ n: number }>(d1, `SELECT COUNT(*) AS n FROM evidence WHERE source = 'sim' AND ${NOT_TRAP}`),
	]);
	const slipOf = new Map(lensSlips.map((row) => [row.game, story(row)]));
	return {
		simulated: simulated[0]?.n ?? 0,
		totals: totals[0] ?? { rounds: 0, score: 0, players: 0, answers: 0, cantons: 0, languages: 0 },
		byCanton,
		byTopic,
		lenses: lenses.map((l) => ({ ...l, slip: slipOf.get(l.game) ?? null })),
		byReason,
		byLanguage,
		byModel,
		byLevel,
		compare,
		timeline,
		slips: await withCredits(d1, slips.map(story)),
		nailed: nailed.map(story),
		contributors,
		cantonTopic,
		placements,
		inference,
	};
}

async function inferenceStats(d1: D1Database, scope: Scope): Promise<InferenceStats> {
	const calls = `(SELECT * FROM calls WHERE source IN ${sources(scope)}) AS calls`;
	const [totals, latencies, byPurpose, byModel] = await Promise.all([
		all<Omit<InferenceStats, "p50Latency" | "p95Latency" | "byPurpose" | "byModel">>(
			d1,
			`SELECT COUNT(*) AS calls, SUM(CASE WHEN ok = 0 THEN 1 ELSE 0 END) AS failed,
			 COALESCE(SUM(prompt_tokens), 0) AS promptTokens, COALESCE(SUM(completion_tokens), 0) AS completionTokens,
			 COALESCE(SUM(reasoning_tokens), 0) AS reasoningTokens, COALESCE(SUM(cached_tokens), 0) AS cachedTokens,
			 COALESCE(AVG(latency_ms), 0) AS avgLatency, COALESCE(SUM(attempts - 1), 0) AS retries FROM ${calls}`,
		),
		all<{ latency: number }>(d1, `SELECT latency_ms AS latency FROM ${calls} WHERE ok = 1 ORDER BY latency_ms`),
		all<InferenceStats["byPurpose"][number]>(
			d1,
			`SELECT purpose, COUNT(*) AS n, AVG(latency_ms) AS avgLatency, SUM(completion_tokens) AS completionTokens
			 FROM ${calls} GROUP BY purpose ORDER BY n DESC`,
		),
		all<InferenceStats["byModel"][number]>(d1, `SELECT model, COUNT(*) AS n FROM ${calls} GROUP BY model ORDER BY n DESC`),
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
	const where: string[] = [NOT_TRAP];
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
	const [evidence, answers, flags, contributors] = await Promise.all([
		all(
			d1,
			`SELECT id, game, round, created_at AS createdAt, model, language, canton, item, level, topic, prompt, model_output AS modelOutput,
			 score, outcome, reason, detail, reactions, source FROM evidence WHERE ${NOT_TRAP} ORDER BY created_at`,
		),
		all<{ speaks: string | null }>(
			d1,
			`SELECT a.evidence_id AS evidenceId, a.text, a.language, a.canton, a.votes, a.created_at AS createdAt,
			 CASE WHEN p.share = 1 THEN p.languages END AS speaks,
			 CASE WHEN p.credit = 1 THEN p.handle END AS author
			 FROM answers a LEFT JOIN players p ON p.id = a.player_id
			 WHERE a.evidence_id IN ${REAL_ROUNDS} ORDER BY a.created_at`,
		),
		all(
			d1,
			`SELECT evidence_id AS evidenceId, verdict, reason, note, created_at AS createdAt FROM flags
			 WHERE evidence_id IN ${REAL_ROUNDS} ORDER BY created_at`,
		),
		all<{ handle: string }>(
			d1,
			`SELECT handle FROM players WHERE credit = 1 AND handle IS NOT NULL AND source = 'play'
			 AND id IN (SELECT player_id FROM contributions) ORDER BY handle`,
		),
	]);
	return {
		licence: "CC BY-SA 4.0",
		generatedAt: Date.now(),
		description:
			"Rounds of party games that test how well the Apertus model knows Swiss languages and culture. score: 0 = Apertus got it wrong or was caught, 1 = Apertus got it right or passed as human. outcome is the result in the game's own terms. source: play = real players, sim = real Apertus answers judged by simulated players.",
		/** Credited contributors (attribution); everyone else stays anonymous. */
		contributors: contributors.map((c) => `@${c.handle}`),
		/** Where the game content comes from; ShareAlike sources set the dataset's licence. */
		sources: SEED_SOURCES,
		evidence,
		/** `speaks`: the languages the author says they speak, while they share. */
		answers: answers.map(({ speaks, ...answer }) => ({ ...answer, speaks: speaks ? JSON.parse(speaks) : null })),
		/** Players saying a reveal was not right; no names, and notes only from players who share. */
		flags,
	};
}

/** Everything stored about one player, for export. */
export async function exportPlayer(d1: D1Database, playerId: string) {
	const [profile, contributions, answers, flags, daily, sessions, passkeys, retiredHandles, reports, pendingEmail] = await Promise.all([
		all(d1, "SELECT * FROM players WHERE id = ?", playerId),
		all(d1, "SELECT * FROM contributions WHERE player_id = ?", playerId),
		all(d1, "SELECT * FROM answers WHERE player_id = ?", playerId),
		all(d1, "SELECT * FROM flags WHERE player_id = ?", playerId),
		all(d1, "SELECT * FROM daily_answers WHERE player_id = ?", playerId),
		// Session secrets stay out: only when each browser signed in and was last seen.
		all(d1, "SELECT created_at, last_seen FROM sessions WHERE player_id = ?", playerId),
		all(d1, "SELECT id, transports, created_at FROM passkeys WHERE player_id = ?", playerId),
		all(d1, "SELECT handle, retired_at FROM retired_handles WHERE player_id = ?", playerId),
		all(d1, "SELECT handle, created_at FROM reports WHERE reporter_id = ?", playerId),
		all(d1, "SELECT email, expires_at FROM email_tokens WHERE player_id = ? AND kind = 'confirm'", playerId),
	]);
	return {
		exportedAt: Date.now(),
		profile: profile[0] ?? null,
		contributions,
		answers,
		flags,
		daily,
		sessions,
		passkeys,
		retiredHandles,
		reports,
		pendingEmail: pendingEmail[0] ?? null,
	};
}

/** Remove a player and everything linked to them. Evidence rows stay: they hold no personal data. */
export async function deletePlayer(d1: D1Database, playerId: string) {
	await d1.batch([
		d1.prepare("DELETE FROM answers WHERE player_id = ?").bind(playerId),
		d1.prepare("DELETE FROM flags WHERE player_id = ?").bind(playerId),
		d1.prepare("DELETE FROM contributions WHERE player_id = ?").bind(playerId),
		d1.prepare("DELETE FROM daily_answers WHERE player_id = ?").bind(playerId),
		d1.prepare("DELETE FROM retired_handles WHERE player_id = ?").bind(playerId),
		d1.prepare("DELETE FROM reports WHERE reporter_id = ?").bind(playerId),
		d1.prepare("DELETE FROM passkeys WHERE player_id = ?").bind(playerId),
		d1.prepare("DELETE FROM email_tokens WHERE player_id = ?").bind(playerId),
		d1.prepare("DELETE FROM players WHERE id = ?").bind(playerId),
	]);
}

export async function me(d1: D1Database, playerId: string): Promise<MeData | null> {
	const profile = await d1
		.prepare(`SELECT id, name, canton, locale, share, created_at AS createdAt, handle, credit,
			 (SELECT COUNT(*) FROM passkeys WHERE player_id = players.id) AS passkeys,
			 recovery_email AS email,
			 (SELECT email FROM email_tokens WHERE player_id = players.id AND kind = 'confirm' AND expires_at > ?) AS pendingEmail
			 FROM players WHERE id = ?`)
		.bind(Date.now(), playerId)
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
			`SELECT e.game, COUNT(DISTINCT c.evidence_id) AS n, SUM(c.points) AS points,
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

/** Delete shared answers and the notes on flags; the flags themselves hold no text and stay. */
export async function forgetAnswers(d1: D1Database, playerId: string) {
	await d1.batch([
		d1.prepare("DELETE FROM answers WHERE player_id = ?").bind(playerId),
		d1.prepare("UPDATE flags SET note = NULL WHERE player_id = ?").bind(playerId),
	]);
}

/** Judgements where a player could see through Apertus: votes and guesses with a right answer. */
const JUDGED = `c.correct IS NOT NULL AND c.evidence_id IN ${REAL_ROUNDS}`;
const MIN_VOTES = 20;
const WEEK_MS = 7 * 24 * 3600 * 1000;

/** Named people only, and only real ones: a ranking of simulated players would mislead. */
async function hunters(d1: D1Database, since: number): Promise<Hunter[]> {
	return all<Hunter>(
		d1,
		`SELECT p.handle, p.canton, COUNT(*) AS votes, AVG(c.correct) AS rate
		 FROM contributions c JOIN players p ON p.id = c.player_id
		 WHERE ${JUDGED} AND p.handle IS NOT NULL AND p.credit = 1 AND p.source = 'play' AND ${UNREPORTED} AND c.created_at >= ?
		 GROUP BY p.id HAVING votes >= ? ORDER BY rate DESC, votes DESC LIMIT 20`,
		since,
		MIN_VOTES,
	);
}

/** The sharpest players (claimed, credited names only) and cantons, each ranked by their share of right answers. */
/** Credited contributors with a public page, for the sitemap. */
export async function publicHandles(d1: D1Database): Promise<string[]> {
	const rows = await all<{ handle: string }>(
		d1,
		`SELECT p.handle FROM players p
		 WHERE p.credit = 1 AND p.handle IS NOT NULL AND ${UNREPORTED}
		   AND EXISTS (SELECT 1 FROM contributions c WHERE c.player_id = p.id)
		 ORDER BY p.handle LIMIT 5000`,
	);
	return rows.map((r) => r.handle);
}

export async function leaderboard(d1: D1Database, viewer: string | null, scope: Scope): Promise<Leaderboard> {
	const weekAgo = Date.now() - WEEK_MS;
	const [week, allTime, cantons, you] = await Promise.all([
		hunters(d1, weekAgo),
		hunters(d1, 0),
		all<Leaderboard["cantons"][number]>(
			d1,
			`SELECT p.canton, COUNT(*) AS votes, AVG(c.correct) AS rate
			 FROM contributions c JOIN players p ON p.id = c.player_id
			 WHERE ${JUDGED} AND p.canton IS NOT NULL AND p.source IN ${sources(scope)} AND c.created_at >= ?
			 GROUP BY p.canton HAVING votes >= ? ORDER BY rate DESC`,
			weekAgo,
			MIN_VOTES,
		),
		viewer
			? all<{ votes: number; rate: number | null; handle: string | null; credit: number }>(
					d1,
					`SELECT COUNT(c.correct) AS votes, AVG(c.correct) AS rate, p.handle, p.credit
					 FROM players p LEFT JOIN contributions c ON c.player_id = p.id AND ${JUDGED}
					 WHERE p.id = ? GROUP BY p.id`,
					viewer,
				)
			: Promise.resolve([]),
	]);
	const mine = you[0];
	return {
		minVotes: MIN_VOTES,
		week,
		all: allTime,
		cantons,
		you: mine ? { votes: mine.votes, rate: mine.rate ?? 0, handle: mine.handle, credit: mine.credit === 1 } : null,
	};
}

/** Public page of a credited contributor; anonymous and unknown handles have none. */
export async function publicProfile(d1: D1Database, handle: string): Promise<PublicProfile | null> {
	const player = await d1
		.prepare(
			`SELECT p.id, p.handle, p.canton,
			   COALESCE((SELECT MIN(e.created_at) FROM contributions c JOIN evidence e ON e.id = c.evidence_id WHERE c.player_id = p.id), p.created_at) AS since
			 FROM players p
			 WHERE p.id = COALESCE(
			   (SELECT id FROM players WHERE handle = ?1),
			   (SELECT player_id FROM retired_handles WHERE handle = ?1 AND retired_at > ?2)
			 ) AND p.credit = 1 AND ${UNREPORTED}`,
		)
		.bind(handle.toLowerCase(), Date.now() - HANDLE_HOLD_MS)
		.first<{ id: string; handle: string; canton: PublicProfile["canton"]; since: number }>();
	if (!player) return null;
	const [totals, byGame, recent] = await Promise.all([
		all<{ rounds: number; votes: number; rate: number | null }>(
			d1,
			`SELECT COUNT(DISTINCT c.evidence_id) AS rounds, COUNT(c.correct) AS votes, AVG(c.correct) AS rate
			 FROM contributions c WHERE c.player_id = ?`,
			player.id,
		),
		all<PublicProfile["byGame"][number]>(
			d1,
			`SELECT e.game, COUNT(DISTINCT e.id) AS n FROM contributions c JOIN evidence e ON e.id = c.evidence_id
			 WHERE c.player_id = ? GROUP BY e.game ORDER BY n DESC`,
			player.id,
		),
		all<StoryRow>(
			d1,
			`SELECT ${STORY} FROM evidence
			 WHERE id IN (SELECT evidence_id FROM contributions WHERE player_id = ?) ORDER BY created_at DESC LIMIT 6`,
			player.id,
		),
	]);
	const t = totals[0];
	return {
		handle: player.handle,
		canton: player.canton,
		since: player.since,
		rounds: t?.rounds ?? 0,
		votes: t?.votes ?? 0,
		rate: t?.rate ?? 0,
		byGame,
		recent: recent.map(story),
	};
}

/** Record that someone finds a public name inappropriate; once per person and name. */
export async function reportHandle(d1: D1Database, handle: string, reporter: string): Promise<void> {
	await d1
		.prepare("INSERT OR IGNORE INTO reports (handle, reporter_id, created_at) VALUES (?, ?, ?)")
		.bind(handle.toLowerCase(), reporter, Date.now())
		.run();
}

/** Who got each round right: real players' credited names, everyone else counted. */
async function withCredits(d1: D1Database, stories: EvidenceStory[]): Promise<EvidenceStory[]> {
	if (!stories.length) return stories;
	const rows = await all<{ evidence: string; handle: string | null; n: number }>(
		d1,
		`SELECT c.evidence_id AS evidence,
		   CASE WHEN p.credit = 1 AND p.source = 'play' AND p.handle IS NOT NULL AND ${UNREPORTED} THEN p.handle END AS handle,
		   COUNT(*) AS n
		 FROM contributions c JOIN players p ON p.id = c.player_id
		 WHERE c.correct = 1 AND c.evidence_id IN (${stories.map(() => "?").join(",")})
		 GROUP BY 1, 2`,
		...stories.map((s) => s.id),
	);
	const credits = new Map<string, NonNullable<EvidenceCard["foundBy"]>>();
	for (const row of rows) {
		const credit = credits.get(row.evidence) ?? { handles: [], others: 0 };
		if (row.handle) credit.handles.push(row.handle);
		else credit.others += row.n;
		credits.set(row.evidence, credit);
	}
	return stories.map((s) => ({ ...s, foundBy: credits.get(s.id) ?? null }));
}
