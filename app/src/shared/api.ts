import type { CantonCode } from "./cantons";
import type { Reason, Topic } from "./evidence";
import type { GameId } from "./games";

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
	outcome: string;
	reason: Reason | null;
	score: number;
	reactions: number;
	createdAt: number;
}

/** An evidence card with the game specific detail needed to tell its story. */
export type EvidenceStory = EvidenceCard & { detail: Record<string, unknown> };

/** One game seen as a way of testing Apertus. */
export interface Lens extends Aggregate {
	game: GameId;
	/** Where Are You From?: average distance of Apertus's guess. */
	km: number | null;
	/** The round that shows best where Apertus slips in this game. */
	slip: EvidenceStory | null;
}

export interface AtlasData {
	totals: { rounds: number; score: number; players: number; answers: number; cantons: number; languages: number };
	byCanton: (Aggregate & { canton: CantonCode })[];
	byTopic: (Aggregate & { topic: Topic })[];
	lenses: Lens[];
	byReason: { reason: Reason; n: number }[];
	byLanguage: (Aggregate & { language: string })[];
	byModel: (Aggregate & { model: string; first: number })[];
	timeline: (Aggregate & { t: number })[];
	/** Rounds where Apertus got it wrong, most reacted first. */
	slips: EvidenceStory[];
	/** Rounds where Apertus got it right. */
	nailed: EvidenceStory[];
	contributors: { canton: CantonCode; n: number }[];
	cantonTopic: (Aggregate & { canton: CantonCode; topic: Topic })[];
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

export interface MeData {
	profile: { id: string; name: string; canton: CantonCode | null; locale: string; share: number; createdAt: number };
	totals: { rounds: number; points: number; correct: number; judged: number };
	byGame: { game: GameId; n: number; points: number; correct: number }[];
	byDay: { t: number; n: number; points: number }[];
	cantons: (Aggregate & { canton: CantonCode })[];
	recent: (EvidenceStory & { roles: string[]; points: number; correct: number | null })[];
	answers: { id: string; text: string; votes: number; game: GameId; prompt: string; createdAt: number }[];
	rank: { better: number; total: number };
}
