import type { CantonCode } from "./cantons";
import type { GameId } from "./games";
import type { Measures } from "./games/painter";
import type { CardKind, Check } from "./games/tour";
import type { RoundLevel } from "./levels";
import type { LocalizedText } from "./locale";

/** Knowledge areas the findings page groups evidence by. */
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
	"art",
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

/** Why a player says what Apertus (or the reference answer) showed on a reveal is not right. */
export const FLAG_REASONS = ["meaning", "vocabulary", "grammar", "tone", "region", "outdated", "offensive"] as const;
export type FlagReason = (typeof FLAG_REASONS)[number];

/** Longest note a player may add to a flag. */
export const FLAG_NOTE_MAX = 60;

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
	/** The seed entry the round is about (an expression, situation, cliché or proverb id), if it has one. */
	item: string | null;
	/** How hard the round was for the room that played it. */
	level: RoundLevel;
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

/** What each game records about a round in `Evidence.detail`, beyond the shared fields. */
export interface EvidenceDetails {
	impostor: {
		situation: string;
		town: string;
		options: number;
		voters: number;
		/** Apertus' own line about the round, added once its analysis is back. */
		comment?: LocalizedText | null;
	};
	bluff: {
		expression: string;
		meaning: string;
		variety: string;
		cantons: CantonCode[];
		locale: string;
		options: number;
		/** Author of the fake meaning Apertus picked, when it was fooled. */
		fooledBy: string | null;
		humansRight: number | null;
	};
	wherefrom: {
		situation: string;
		guess: CantonCode;
		km: number;
		clues: string | null;
		humans: { canton: CantonCode; km: number }[];
	};
	cliche: {
		cliche: string;
		apertus: { word: string; p: number }[];
		/** The players' answers grouped, and whether Apertus had each among its top guesses. */
		groups: { text: string; n: number; predicted: boolean }[];
	};
	telephone: {
		route: string[];
		chain: string[];
		proverb: string | null;
		options: number;
	};
	painter: {
		/** The painting, and what Apertus was given of it. */
		work: string;
		title: string;
		measures: Measures;
		/** The work Apertus picked. */
		guess: string;
		options: number;
		/** Share of the players who named the painting, null when nobody answered. */
		humansRight: number | null;
	};
	tour: {
		/** The seed entry shown: an expression, or a trap. */
		item: string;
		/** A trap is a false claim the game wrote. findings totals leave traps out. */
		trap: boolean;
		card: CardKind;
		/** The correct meaning or fact, in the room's language. */
		reference: string;
		locale: string;
		verdicts: { ok: number; wrong: number; unsure: number };
		/** Verdicts from players who could know the card; 0 when none could. */
		inScope: number;
		/** Apertus's own check of its explanation against the reference; null for a trap or a failed check. */
		auto: Check | null;
	};
}
