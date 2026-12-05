import { z } from "zod";
import { CANTON_CODES, type CantonCode } from "./cantons";
import { GAME_IDS, type GameId } from "./games";
import { LOCALES, type Locale } from "./locale";

/** Profile a player chooses on their device. Sent on every connect. */
export const profileSchema = z.object({
	name: z.string().trim().min(1).max(24),
	canton: z.enum(CANTON_CODES as [CantonCode, ...CantonCode[]]).nullable(),
	locale: z.enum(LOCALES),
	/** Consent to store this player's answers in the open commons. */
	share: z.boolean(),
});
export type Profile = z.infer<typeof profileSchema>;

export const REACTIONS = ["laugh", "wow", "bot", "heart", "fire"] as const;
export type Reaction = (typeof REACTIONS)[number];

export const clientMessageSchema = z.discriminatedUnion("t", [
	z.object({ t: z.literal("profile"), profile: profileSchema }),
	z.object({ t: z.literal("start"), game: z.enum(GAME_IDS) }),
	z.object({ t: z.literal("act"), action: z.unknown() }),
	z.object({ t: z.literal("skip") }),
	/** A player has read the rules and is ready to play. */
	z.object({ t: z.literal("ready") }),
	z.object({ t: z.literal("lobby") }),
	z.object({ t: z.literal("react"), reaction: z.enum(REACTIONS) }),
	z.object({ t: z.literal("kick"), player: z.string() }),
]);
export type ClientMessage = z.infer<typeof clientMessageSchema>;

export interface PlayerView {
	id: string;
	name: string;
	canton: CantonCode | null;
	connected: boolean;
	host: boolean;
	score: number;
}

export interface Standing {
	id: string;
	name: string;
	score: number;
}

export type StageView =
	| { kind: "lobby" }
	/** Everyone reads the rules before the game starts. */
	| { kind: "intro"; game: GameId; deadline: number; duration: number; ready: string[] }
	| {
			kind: "game";
			game: GameId;
			round: number;
			rounds: number;
			/** Name of the current phase, e.g. "write" or "vote". */
			phase: string;
			/** Epoch ms when the current phase ends, if timed. */
			deadline: number | null;
			/** Length of the current timed phase in ms. */
			duration: number | null;
			view: unknown;
	  }
	| { kind: "podium"; game: GameId; standings: Standing[]; apertusScore: number };

export interface RoomView {
	code: string;
	/** The viewer's public id, or null for a big screen. */
	you: string | null;
	players: PlayerView[];
	stage: StageView;
	/** Server time, so clients can correct clock skew for timers. */
	now: number;
	/** The Apertus model playing in this party, shown for transparency. */
	model: string;
	/** The language most players use; the big screen shows the party in it. */
	locale: Locale;
}

export type ServerMessage =
	| { t: "room"; room: RoomView }
	| { t: "react"; from: string; reaction: Reaction }
	| { t: "error"; code: ErrorCode };

export type ErrorCode = "not-host" | "not-enough-players" | "bad-action" | "kicked";

/** Room codes avoid letters that look alike (0/O, 1/I/L). */
export const ROOM_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ";
export const ROOM_CODE_LENGTH = 4;

export function isRoomCode(value: string): boolean {
	return new RegExp(`^[${ROOM_ALPHABET}]{${ROOM_CODE_LENGTH}}$`).test(value);
}

export function sendable(message: ClientMessage): string {
	return JSON.stringify(message);
}

export type { Locale };
