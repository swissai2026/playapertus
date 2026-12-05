import type { CantonCode } from "../cantons";
import type { Reason } from "../evidence";
import type { LocalizedText } from "../locale";

export type ImpostorAction = { type: "write"; text: string } | { type: "vote"; option: string };

export const APERTUS = "apertus";

export interface ImpostorPlace {
	canton: CantonCode;
	town: string;
}

export interface ImpostorOption {
	key: string;
	text: string;
}

export type ImpostorView =
	| {
			phase: "write";
			place: ImpostorPlace;
			prompt: LocalizedText;
			/** Players writing this round; the others only vote. */
			writers: string[];
			done: string[];
			mine: string | null;
	  }
	| { phase: "waiting"; place: ImpostorPlace; prompt: LocalizedText }
	| {
			phase: "vote";
			place: ImpostorPlace;
			prompt: LocalizedText;
			options: ImpostorOption[];
			/** The viewer's own option key, which they cannot vote for. */
			own: string | null;
			mine: string | null;
			done: string[];
	  }
	| {
			phase: "reveal";
			place: ImpostorPlace;
			prompt: LocalizedText;
			/** Players who wrote the line; empty for Apertus's line, whose key is `bot`. */
			options: (ImpostorOption & { authors: string[]; voters: string[] })[];
			bot: string;
			caught: boolean;
			points: Record<string, number>;
			comment: LocalizedText | null;
			reason: Reason | null;
	  };
