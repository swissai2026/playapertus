import { z } from "zod";
import { CANTON_CODES, type CantonCode } from "../cantons";
import type { LocalizedText } from "../locale";

export const wherefromActions = z.discriminatedUnion("type", [
	z.object({ type: z.literal("write"), text: z.string().trim().min(1).max(160) }),
	z.object({ type: z.literal("guess"), canton: z.enum(CANTON_CODES as [CantonCode, ...CantonCode[]]) }),
]);
export type WherefromAction = z.infer<typeof wherefromActions>;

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
