import { z } from "zod";
import type { CantonCode } from "../cantons";
import type { LocalizedText } from "../locale";

export const clicheActions = z.object({ type: z.literal("write"), text: z.string().trim().min(1).max(40) });
export type ClicheAction = z.infer<typeof clicheActions>;

export type ClicheView =
	| {
			phase: "write";
			/** The sentence, with "___" for the blank. */
			prompt: LocalizedText;
			canton: CantonCode | null;
			done: string[];
			mine: string | null;
	  }
	| { phase: "waiting"; prompt: LocalizedText; canton: CantonCode | null }
	| {
			phase: "reveal";
			prompt: LocalizedText;
			canton: CantonCode | null;
			/** Apertus's most likely words for the blank, with the players who said them. */
			apertus: { word: string; probability: number; players: string[] }[];
			/** What the room said, biggest group first. */
			groups: { text: string; players: string[] }[];
			points: Record<string, number>;
	  };
