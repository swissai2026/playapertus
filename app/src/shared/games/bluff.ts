import { z } from "zod";
import type { CantonCode } from "../cantons";
import type { LocalizedText } from "../locale";

export const bluffActions = z.discriminatedUnion("type", [
	z.object({ type: z.literal("write"), text: z.string().trim().min(1).max(120) }),
	z.object({ type: z.literal("vote"), option: z.string() }),
]);
export type BluffAction = z.infer<typeof bluffActions>;

/** Author of the real meaning among the options. */
export const TRUTH = "truth";

export interface BluffWord {
	term: string;
	/** The language code the term is in, e.g. "fr", "gsw", "rm". */
	language: string;
	cantons: CantonCode[];
}

export interface BluffOption {
	key: string;
	text: string;
}

export type BluffView =
	| {
			phase: "write";
			word: BluffWord;
			writers: string[];
			done: string[];
			mine: string | null;
			/** The viewer's last bluff was the real meaning; they must write another. */
			rejected: boolean;
	  }
	| {
			phase: "vote";
			word: BluffWord;
			options: BluffOption[];
			own: string | null;
			mine: string | null;
			done: string[];
	  }
	| { phase: "waiting"; word: BluffWord }
	| {
			phase: "reveal";
			word: BluffWord;
			/** Players who wrote the bluff; empty for the real meaning, whose key is `truth`. */
			options: (BluffOption & { authors: string[]; voters: string[] })[];
			truth: string;
			/** Option key Apertus picked, null when it could not answer. */
			apertus: string | null;
			meaning: LocalizedText;
			example: string | null;
			points: Record<string, number>;
	  };
