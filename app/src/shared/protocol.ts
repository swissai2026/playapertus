import type { CantonCode } from "./cantons";
import { GAMES, type GameId } from "./games";
import type { Locale } from "./locale";

/** Profile a player chooses on their device. Sent on every connect. */
export interface Profile {
	name: string;
	canton: CantonCode | null;
	locale: Locale;
	/** Consent to store this player's answers in the open commons. */
	share: boolean;
}

export const REACTIONS = ["laugh", "wow", "bot", "heart", "fire"] as const;
export type Reaction = (typeof REACTIONS)[number];

export type ClientMessage =
	| { t: "profile"; profile: Profile }
	| { t: "start"; game: GameId }
	| { t: "act"; action: unknown }
	/** Skip what is on screen; `at` is its `skipToken`, so a skip that arrives late does nothing. */
	| { t: "skip"; at: string }
	/** A player has read the rules and is ready to play. */
	| { t: "ready" }
	| { t: "lobby" }
	| { t: "react"; reaction: Reaction }
	| { t: "kick"; player: string };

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

export type ErrorCode = "not-host" | "not-enough-players" | "needs-canton" | "bad-action" | "kicked";

/** Names the rules screen or the phase of a game round, for `skip`. */
export const INTRO_TOKEN = "intro";
export const skipToken = (round: number, phase: string) => `${round}:${phase}`;

/** Why a game cannot start with these (connected) players, if it cannot. */
export function startProblem(game: GameId, present: { canton: CantonCode | null }[]): "not-enough-players" | "needs-canton" | null {
	if (present.length < GAMES[game].minPlayers) return "not-enough-players";
	if (game === "wherefrom" && present.every((p) => p.canton === null)) return "needs-canton";
	return null;
}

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
