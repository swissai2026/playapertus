import { z } from "zod";
import type { CantonCode } from "../cantons";
import type { Locale } from "../locale";

export const clicheActions = z.object({ type: z.literal("write"), text: z.string().trim().min(1).max(40) });
export type ClicheAction = z.infer<typeof clicheActions>;

/** The sentence everyone in the room fills, in the one language their answers are judged in. */
interface ClicheSentence {
	/** The sentence, with "___" for the blank. */
	sentence: string;
	lang: Locale;
	canton: CantonCode | null;
}

export type ClicheView = ClicheSentence &
	(
		| {
				phase: "write";
				done: string[];
				mine: string | null;
		  }
		| { phase: "waiting" }
		| {
				phase: "reveal";
				/** Apertus's most likely words for the blank, with the players who said them. */
				apertus: { word: string; probability: number; players: string[] }[];
				/** What the room said, biggest group first. */
				groups: { text: string; players: string[] }[];
				points: Record<string, number>;
		  }
	);
