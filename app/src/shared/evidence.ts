import type { CantonCode } from "./cantons";
import type { GameId } from "./games";

/** Knowledge areas the Atlas groups evidence by. */
export const TOPICS = [
	"dialect",
	"vocabulary",
	"idiom",
	"tone",
	"humour",
	"everyday",
	"food",
	"places",
	"traditions",
	"stereotypes",
	"translation",
] as const;
export type Topic = (typeof TOPICS)[number];

/** Why Apertus was caught or wrong, as classified after the round. */
export const REASONS = [
	"vocabulary",
	"grammar",
	"spelling",
	"cliche",
	"tone",
	"too-formal",
	"too-perfect",
	"wrong-language",
	"factual",
	"meaning",
	"none",
] as const;
export type Reason = (typeof REASONS)[number];

/** What happened in a round, in the terms of its game. */
export const OUTCOMES = ["caught", "passed", "right", "close", "wrong", "aligned", "off", "survived", "lost"] as const;
export type Outcome = (typeof OUTCOMES)[number];

/** Did Apertus come out on top in this outcome? null when it was neither right nor wrong (a close guess). */
export const APERTUS_WON: Record<Outcome, boolean | null> = {
	caught: false,
	passed: true,
	right: true,
	close: null,
	wrong: false,
	aligned: true,
	off: false,
	survived: true,
	lost: false,
};

export type ContributionRole = "writer" | "voter" | "guesser" | "author";

export interface Contribution {
	playerId: string;
	role: ContributionRole;
	points: number;
	/** Did this player see through Apertus (voted the bot, found the truth...)? */
	correct: boolean | null;
}

/** A human answer that may be stored, only when its author consented. */
export interface HumanAnswer {
	playerId: string;
	text: string;
	votes: number;
}

/**
 * One observation of what Apertus can or cannot do, produced by every
 * game round. Every visualization reads only this shape.
 */
export interface Evidence {
	id: string;
	game: GameId;
	party: string;
	round: number;
	createdAt: number;
	model: string;
	/** Language or variety of the content, e.g. "fr", "gsw", "it", "rm". */
	language: string;
	canton: CantonCode | null;
	topic: Topic;
	prompt: string;
	modelOutput: string;
	/** How well Apertus did, 0 (fully exposed / wrong) to 1 (passed / right). */
	score: number;
	outcome: Outcome;
	reason: Reason | null;
	detail: Record<string, unknown>;
	contributions: Contribution[];
	answers: HumanAnswer[];
}
