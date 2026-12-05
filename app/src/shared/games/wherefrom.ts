import type { CantonCode } from "../cantons";
import type { LocalizedText } from "../locale";

export type WherefromAction = { type: "write"; text: string } | { type: "guess"; canton: CantonCode };

export interface WherefromGuess {
	canton: CantonCode;
	km: number;
	points: number;
}

export type WherefromView =
	| {
			phase: "write";
			prompt: LocalizedText;
			/** The player whose origin everyone will guess this round. */
			subject: string;
	  }
	| {
			phase: "guess";
			prompt: LocalizedText;
			subject: string;
			answer: string;
			done: string[];
			mine: CantonCode | null;
	  }
	| {
			phase: "reveal";
			prompt: LocalizedText;
			subject: string;
			answer: string;
			canton: CantonCode;
			guesses: (WherefromGuess & { player: string })[];
			apertus: (WherefromGuess & { clues: string }) | null;
			points: Record<string, number>;
	  };
