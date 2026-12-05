import { index, integer, primaryKey, real, sqliteTable, text } from "drizzle-orm/sqlite-core";
import type { Spoken } from "../../shared/languages";
import type { RoundLevel } from "../../shared/levels";

export const players = sqliteTable("players", {
	id: text("id").primaryKey(),
	name: text("name").notNull(),
	canton: text("canton"),
	locale: text("locale").notNull(),
	/** Languages the player says they speak; empty until chosen. */
	languages: text("languages", { mode: "json" }).$type<Spoken[]>().notNull().default([]),
	share: integer("share", { mode: "boolean" }).notNull().default(false),
	/** Public handle (`leo` for @leo), claimed optionally; unique, lower case. */
	handle: text("handle").unique(),
	/** Credit the handle in the dataset and on leaderboards. */
	credit: integer("credit", { mode: "boolean" }).notNull().default(false),
	/** Confirmed recovery address, lower case. Private: never public, never in the dataset. */
	recoveryEmail: text("recovery_email").unique(),
	/** "play" for real people, "sim" for the simulated population. */
	source: text("source").notNull().default("play"),
	createdAt: integer("created_at").notNull(),
	lastSeen: integer("last_seen").notNull(),
});

/** A signed-in browser. Only a hash of the cookie token is stored. */
export const sessions = sqliteTable(
	"sessions",
	{
		tokenHash: text("token_hash").primaryKey(),
		playerId: text("player_id").notNull(),
		createdAt: integer("created_at").notNull(),
		lastSeen: integer("last_seen").notNull(),
	},
	(t) => [index("sessions_player").on(t.playerId)],
);

/** One played game with its full event log, enough to replay it exactly. */
export const games = sqliteTable("games", {
	id: text("id").primaryKey(),
	party: text("party").notNull(),
	game: text("game").notNull(),
	model: text("model").notNull(),
	startedAt: integer("started_at").notNull(),
	endedAt: integer("ended_at").notNull(),
	log: text("log", { mode: "json" }).$type<unknown[]>().notNull(),
	source: text("source").notNull().default("play"),
});

export const evidence = sqliteTable(
	"evidence",
	{
		id: text("id").primaryKey(),
		/** The game this round belongs to; its log may arrive after the evidence. */
		gameId: text("game_id").notNull(),
		game: text("game").notNull(),
		party: text("party").notNull(),
		round: integer("round").notNull(),
		createdAt: integer("created_at").notNull(),
		model: text("model").notNull(),
		language: text("language").notNull(),
		canton: text("canton"),
		/** The seed entry the round is about, if it has one. */
		item: text("item"),
		level: text("level").$type<RoundLevel>().notNull().default("medium"),
		topic: text("topic").notNull(),
		prompt: text("prompt").notNull(),
		modelOutput: text("model_output").notNull(),
		score: real("score").notNull(),
		outcome: text("outcome").notNull(),
		reason: text("reason"),
		detail: text("detail", { mode: "json" }).$type<Record<string, unknown>>().notNull(),
		reactions: integer("reactions").notNull().default(0),
		/** "play" for real rounds, "sim" for the simulated seed. */
		source: text("source").notNull().default("play"),
	},
	(t) => [index("evidence_created").on(t.createdAt), index("evidence_canton").on(t.canton), index("evidence_item").on(t.game, t.item)],
);

export const contributions = sqliteTable(
	"contributions",
	{
		evidenceId: text("evidence_id")
			.notNull()
			.references(() => evidence.id),
		playerId: text("player_id").notNull(),
		role: text("role").notNull(),
		points: integer("points").notNull(),
		correct: integer("correct", { mode: "boolean" }),
		createdAt: integer("created_at").notNull(),
	},
	(t) => [primaryKey({ columns: [t.evidenceId, t.playerId, t.role] }), index("contributions_player").on(t.playerId)],
);

/** Human answers, stored only while their player shares them. */
export const answers = sqliteTable(
	"answers",
	{
		id: text("id").primaryKey(),
		evidenceId: text("evidence_id")
			.notNull()
			.references(() => evidence.id),
		playerId: text("player_id").notNull(),
		text: text("text").notNull(),
		language: text("language").notNull(),
		canton: text("canton"),
		votes: integer("votes").notNull(),
		createdAt: integer("created_at").notNull(),
	},
	(t) => [index("answers_player").on(t.playerId)],
);

/** "Not right?" on a reveal: one per player and round. The note is stored only while the player shares. */
export const flags = sqliteTable(
	"flags",
	{
		evidenceId: text("evidence_id")
			.notNull()
			.references(() => evidence.id),
		playerId: text("player_id").notNull(),
		verdict: text("verdict").notNull().default("wrong"),
		reason: text("reason"),
		note: text("note"),
		createdAt: integer("created_at").notNull(),
	},
	(t) => [primaryKey({ columns: [t.evidenceId, t.playerId] }), index("flags_player").on(t.playerId)],
);

/** Every model request, for inference statistics and transparency. */
export const calls = sqliteTable(
	"calls",
	{
		id: text("id").primaryKey(),
		at: integer("at").notNull(),
		party: text("party"),
		game: text("game"),
		purpose: text("purpose").notNull(),
		model: text("model").notNull(),
		promptTokens: integer("prompt_tokens").notNull(),
		completionTokens: integer("completion_tokens").notNull(),
		reasoningTokens: integer("reasoning_tokens").notNull(),
		cachedTokens: integer("cached_tokens").notNull(),
		latencyMs: integer("latency_ms").notNull(),
		attempts: integer("attempts").notNull(),
		ok: integer("ok", { mode: "boolean" }).notNull(),
		status: integer("status"),
		error: text("error"),
		source: text("source").notNull().default("play"),
	},
	(t) => [index("calls_at").on(t.at)],
);

/** A passkey that signs a contributor in; the private key never leaves their device. */
export const passkeys = sqliteTable(
	"passkeys",
	{
		/** WebAuthn credential id, base64url. */
		id: text("id").primaryKey(),
		playerId: text("player_id").notNull(),
		publicKey: text("public_key").notNull(),
		counter: integer("counter").notNull(),
		transports: text("transports", { mode: "json" }).$type<string[]>().notNull(),
		createdAt: integer("created_at").notNull(),
	},
	(t) => [index("passkeys_player").on(t.playerId)],
);

/** A WebAuthn challenge waiting for its answer, valid for a few minutes. */
export const challenges = sqliteTable("challenges", {
	id: text("id").primaryKey(),
	challenge: text("challenge").notNull(),
	/** Set when registering a passkey for a known player. */
	playerId: text("player_id"),
	expiresAt: integer("expires_at").notNull(),
});

/** The day's puzzle, fixed on its first request so it never changes as evidence grows. */
export const dailyPuzzles = sqliteTable("daily_puzzles", {
	day: text("day").primaryKey(),
	kind: text("kind").notNull(),
	evidenceId: text("evidence_id")
		.notNull()
		.references(() => evidence.id),
	options: text("options", { mode: "json" }).$type<{ key: string; text: string }[]>().notNull(),
	answer: text("answer").notNull(),
	createdAt: integer("created_at").notNull(),
});

/** One answer per player per day. */
export const dailyAnswers = sqliteTable(
	"daily_answers",
	{
		day: text("day").notNull(),
		playerId: text("player_id").notNull(),
		choice: text("choice").notNull(),
		correct: integer("correct", { mode: "boolean" }).notNull(),
		createdAt: integer("created_at").notNull(),
	},
	(t) => [primaryKey({ columns: [t.day, t.playerId] }), index("daily_answers_player").on(t.playerId)],
);

/** Handles a player gave up, held for a while so old links never land on someone else. */
export const retiredHandles = sqliteTable("retired_handles", {
	handle: text("handle").primaryKey(),
	playerId: text("player_id").notNull(),
	retiredAt: integer("retired_at").notNull(),
});

/** "Report name" from public pages, one per reporter and handle, reviewed by hand. */
export const reports = sqliteTable(
	"reports",
	{
		handle: text("handle").notNull(),
		reporterId: text("reporter_id").notNull(),
		createdAt: integer("created_at").notNull(),
	},
	(t) => [primaryKey({ columns: [t.handle, t.reporterId] })],
);

/** A one-time emailed link: to confirm a recovery address or to sign in. Only a hash of the token is stored. */
export const emailTokens = sqliteTable(
	"email_tokens",
	{
		tokenHash: text("token_hash").primaryKey(),
		/** "confirm" saves `email` on the player; "signin" starts a session for them. */
		kind: text("kind").notNull(),
		playerId: text("player_id").notNull(),
		email: text("email").notNull(),
		expiresAt: integer("expires_at").notNull(),
	},
	(t) => [index("email_tokens_player").on(t.playerId)],
);

/** Sign-in link requests by hashed address and by IP, counted to rate limit both. */
export const mailAttempts = sqliteTable(
	"mail_attempts",
	{
		key: text("key").notNull(),
		at: integer("at").notNull(),
	},
	(t) => [index("mail_attempts_key").on(t.key, t.at)],
);
