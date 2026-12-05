import type { CantonCode } from "../cantons";
import type { LocalizedText } from "../locale";

/** What a player thinks of the card: it sounds right, it is not quite right, or they cannot tell. */
export const VERDICTS = ["ok", "wrong", "unsure"] as const;
export type Verdict = (typeof VERDICTS)[number];

export type TourAction = { type: "verdict"; verdict: Verdict };

/** What a card is about. */
export const CARD_KINDS = ["word", "saying", "custom", "place"] as const;
export type CardKind = (typeof CARD_KINDS)[number];

/** How Apertus's own check compares its explanation with the reference. */
export const CHECKS = ["match", "partly", "wrong"] as const;
export type Check = (typeof CHECKS)[number];

/** The card the room judges. A trap and a real explanation read the same until the reveal, so a card shows nothing but a title and Apertus's words. */
export interface TourCard {
	title: string;
}

export type TourView =
	| { phase: "explain"; card: TourCard }
	| { phase: "verdict"; card: TourCard; text: string; mine: Verdict | null; done: string[] }
	| { phase: "waiting"; card: TourCard; text: string }
	| {
			phase: "reveal";
			card: TourCard;
			text: string;
			/** The card was a claim the game wrote, false on purpose. */
			trap: boolean;
			/** The correct meaning or fact, in every language. */
			reference: LocalizedText;
			example: string | null;
			/** Language code and cantons of a word or saying, from the seed. */
			language: string | null;
			cantons: CantonCode[];
			/** Where the reference comes from: a link, or null for a trap, which is original. */
			source: string | null;
			/** Apertus's check of its own explanation; null for a trap or when the check failed. */
			check: Check | null;
			/** Who gave each verdict. */
			verdicts: Record<Verdict, string[]>;
			/** Players who could be expected to know this card. */
			inScope: string[];
			points: Record<string, number>;
	  };
