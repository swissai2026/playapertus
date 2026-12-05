import { z } from "zod";

export const telephoneActions = z.discriminatedUnion("type", [
	z.object({ type: z.literal("write"), text: z.string().trim().min(3).max(140) }),
	z.object({ type: z.literal("match"), option: z.string() }),
]);
export type TelephoneAction = z.infer<typeof telephoneActions>;

/** Who wrote an original: a player id, or this for a Swiss saying from the seed data. */
export const SAYING = "saying";

export interface TelephoneOption {
	key: string;
	text: string;
}

export type TelephoneView =
	| { phase: "write"; writers: string[]; done: string[]; mine: string | null }
	| { phase: "travel"; total: number; arrived: number }
	| {
			phase: "match";
			/** What came out at the end of the trip. */
			result: string;
			/** Languages the sentence went through, original first. */
			route: string[];
			author: string;
			options: TelephoneOption[];
			/** The viewer's own sentence, which they cannot pick. */
			own: string | null;
			mine: string | null;
			done: string[];
	  }
	| {
			phase: "reveal";
			result: string;
			route: string[];
			/** The text at each stop of the route, original first. */
			chain: string[];
			author: string;
			answer: string;
			options: (TelephoneOption & { voters: string[] })[];
			survived: boolean;
			points: Record<string, number>;
	  };
