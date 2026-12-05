import type { CantonCode } from "./cantons";
import type { EvidenceDetails, Outcome, Reason, Topic } from "./evidence";
import type { GameId } from "./games";
import type { RoundLevel } from "./levels";

interface Aggregate {
	n: number;
	score: number;
}

export interface EvidenceCard {
	id: string;
	game: GameId;
	canton: CantonCode | null;
	language: string;
	topic: Topic;
	prompt: string;
	modelOutput: string;
	outcome: Outcome;
	reason: Reason | null;
	score: number;
	reactions: number;
	createdAt: number;
	/** How many players said Apertus's answer on this round was not right. */
	flags?: number;
	/** Who got the round right, on cards that show it: credited handles, the rest counted. */
	foundBy?: { handles: string[]; others: number } | null;
}

/** An evidence card with the game specific detail needed to tell its story. */
export type EvidenceStory = { [G in GameId]: EvidenceCard & { game: G; detail: EvidenceDetails[G] } }[GameId];

/** One game seen as a way of testing Apertus. */
export interface Lens extends Aggregate {
	game: GameId;
	/** Where Are You From?: average distance of Apertus's guess. */
	km: number | null;
	/** The round that shows best where Apertus slips in this game. */
	slip: EvidenceStory | null;
}

/** Where a row comes from: real players, or the simulated seed population. */
export type Source = "play" | "sim";
/** Which rounds a view counts: everything, or one source. */
export type Scope = Source | "all";

/** Narrows the Atlas to one round level and one model; each is optional. */
export interface AtlasFilter {
	level?: RoundLevel;
	model?: string;
}

export interface AtlasData {
	/** Simulated rounds in the whole dataset, whatever the scope. */
	simulated: number;
	totals: { rounds: number; score: number; players: number; answers: number; cantons: number; languages: number };
	byCanton: (Aggregate & { canton: CantonCode })[];
	byTopic: (Aggregate & { topic: Topic })[];
	lenses: Lens[];
	byReason: { reason: Reason; n: number }[];
	byLanguage: (Aggregate & { language: string })[];
	byModel: (Aggregate & { model: string; first: number })[];
	/** Per level over all models, whatever level and model are chosen. */
	byLevel: (Aggregate & { level: RoundLevel })[];
	/** Per model and level, whatever model and level are chosen: the fair comparison. */
	compare: (Aggregate & { model: string; level: RoundLevel; first: number })[];
	timeline: (Aggregate & { t: number })[];
	/** Rounds where Apertus got it wrong, most reacted first. */
	slips: EvidenceStory[];
	/** Rounds where Apertus got it right. */
	nailed: EvidenceStory[];
	contributors: { canton: CantonCode; n: number }[];
	cantonTopic: (Aggregate & { canton: CantonCode; topic: Topic })[];
	/** Where Are You From?: where the speaker was really from, and where Apertus placed them. */
	placements: { from: CantonCode; to: CantonCode; n: number }[];
	inference: InferenceStats;
}

export interface InferenceStats {
	calls: number;
	failed: number;
	promptTokens: number;
	completionTokens: number;
	reasoningTokens: number;
	cachedTokens: number;
	avgLatency: number;
	p50Latency: number;
	p95Latency: number;
	retries: number;
	byPurpose: { purpose: string; n: number; avgLatency: number; completionTokens: number }[];
	byModel: { model: string; n: number }[];
}

export interface EvidenceQuery {
	game?: string;
	canton?: string;
	language?: string;
	outcome?: string;
	source?: string;
	offset?: number;
}

export interface EvidencePage {
	rows: (EvidenceCard & { model: string; source: string; detail: Record<string, unknown> })[];
	total: number;
}

/** Live event pushed to Atlas viewers. */
export interface PulseEvent {
	t: "evidence";
	evidence: Omit<EvidenceCard, "reactions"> & { players: number };
}

export interface Hunter {
	handle: string;
	canton: CantonCode | null;
	votes: number;
	/** Share of judgements that saw through Apertus. */
	rate: number;
}

export interface Leaderboard {
	/** Fewest judgements to appear on a board. */
	minVotes: number;
	week: Hunter[];
	all: Hunter[];
	cantons: { canton: CantonCode; votes: number; rate: number }[];
	/** The viewer's own standing, whatever their status. */
	you: { votes: number; rate: number; handle: string | null; credit: boolean } | null;
}

/** A credited contributor's public page. */
export interface PublicProfile {
	handle: string;
	canton: CantonCode | null;
	since: number;
	rounds: number;
	votes: number;
	rate: number;
	byGame: { game: GameId; n: number }[];
	recent: EvidenceStory[];
}

/** Optional features this deployment has switched on. */
export interface Features {
	/** Recovery email and sign-in links: on only where mail can be sent. */
	mail: boolean;
}

export interface MeData {
	profile: {
		id: string;
		name: string;
		canton: CantonCode | null;
		locale: string;
		share: number;
		createdAt: number;
		handle: string | null;
		credit: number;
		passkeys: number;
		/** Confirmed recovery email; only ever shown to its owner. */
		email: string | null;
		/** Address waiting for its confirmation link. */
		pendingEmail: string | null;
	};
	totals: { rounds: number; points: number; correct: number; judged: number };
	byGame: { game: GameId; n: number; points: number; correct: number }[];
	byDay: { t: number; n: number; points: number }[];
	cantons: (Aggregate & { canton: CantonCode })[];
	recent: (EvidenceStory & { roles: string[]; points: number; correct: number | null })[];
	answers: { id: string; text: string; votes: number; game: GameId; prompt: string; createdAt: number }[];
	rank: { better: number; total: number };
}
