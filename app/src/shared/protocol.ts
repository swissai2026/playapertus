import type { CantonCode } from "./cantons";
import type { FlagReason } from "./evidence";
import { GAMES, type GameId } from "./games";
import type { Spoken } from "./languages";
import type { Level } from "./levels";
import type { Locale } from "./locale";
import type { Look } from "./look";
import { hasLogprobs, type ModelId } from "./models";

/** Profile a player chooses on their device. Sent on every connect. */
export interface Profile {
	name: string;
	canton: CantonCode | null;
	locale: Locale;
	/** Languages the player speaks; empty until they choose, then the guess from canton and app language applies. */
	languages: Spoken[];
	/** Consent to store this player's answers in the open commons. */
	share: boolean;
}

export const REACTIONS = ["laugh", "wow", "apertus", "heart", "fire"] as const;
export type Reaction = (typeof REACTIONS)[number];

export type ClientMessage =
	| { t: "profile"; profile: Profile }
	| { t: "start"; game: GameId; level: Level; model: ModelId }
	| { t: "act"; action: unknown }
	/** Skip what is on screen; `at` is its `skipToken`, so a skip that arrives late does nothing. */
	| { t: "skip"; at: string }
	/** A player has read the rules and is ready to play. */
	| { t: "ready" }
	| { t: "lobby" }
	| { t: "react"; reaction: Reaction }
	/** "Not right?" on the reveal of `evidence`; sending it again changes the reason or note. */
	| { t: "flag"; evidence: string; reason: FlagReason | null; note: string }
	| { t: "unflag"; evidence: string }
	| { t: "kick"; player: string }
	/** The host's style and scheme, for the big screen. */
	| { t: "look"; look: Look };

export interface PlayerView {
	id: string;
	name: string;
	canton: CantonCode | null;
	connected: boolean;
	host: boolean;
	score: number;
	/** Rounds in a row, up to the last scoreboard, in which this player scored. */
	streak: number;
}

export interface Standing {
	id: string;
	name: string;
	score: number;
}

/** The "Not right?" state of a reveal: how many players flagged it, and the viewer's own flag. */
export interface FlagView {
	evidence: string;
	count: number;
	mine: { reason: FlagReason | null; note: string } | null;
}

/** The scoreboard between two rounds, shown for this long at full speed (and scaled with the game timers). */
export const BOARD_MS = 5500;
/** Phase name of the scoreboard. */
export const BOARD_PHASE = "scores";

/** What the last round changed: points per player, and where Apertus stands. */
export interface Board {
	gains: Record<string, number>;
	apertus: { score: number; gain: number };
}

/** A player's end card. */
export interface PlayerCard {
	best: number;
	bestRound: number;
	caught: number;
	fooled: number;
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
			/** Set on a reveal that recorded evidence. */
			flag: FlagView | null;
			/** Set while the scoreboard is up. */
			board: Board | null;
	  }
	| { kind: "podium"; game: GameId; standings: Standing[]; apertusScore: number; cards: Record<string, PlayerCard> };

export interface RoomView {
	code: string;
	/** The viewer's public id, or null for a big screen. */
	you: string | null;
	players: PlayerView[];
	stage: StageView;
	/** Server time, so clients can correct clock skew for timers. */
	now: number;
	/** The Apertus model of this party: what the host picked, shown for transparency. */
	model: string;
	/** The language most players use; the big screen shows the party in it. */
	locale: Locale;
	/** What the host picked for the next game. */
	level: Level;
	/** The host's look, which the big screen takes on; null until the host sends it. */
	look: Look | null;
}

export type ServerMessage =
	| { t: "room"; room: RoomView }
	| { t: "react"; from: string; reaction: Reaction }
	| { t: "error"; code: ErrorCode };

export type ErrorCode =
	| "not-host"
	| "not-enough-players"
	| "too-many-players"
	| "needs-canton"
	| "needs-logprobs"
	| "bad-action"
	| "kicked";

/** Names the rules screen or the phase of a game round, for `skip`. */
export const INTRO_TOKEN = "intro";
export const skipToken = (round: number, phase: string) => `${round}:${phase}`;

/** Why a game cannot start with these (connected) players, if it cannot. */
export function startProblem(
	game: GameId,
	present: { canton: CantonCode | null }[],
	model?: string,
): "not-enough-players" | "too-many-players" | "needs-canton" | "needs-logprobs" | null {
	if (present.length < GAMES[game].minPlayers) return "not-enough-players";
	if (present.length > (GAMES[game].maxPlayers ?? Number.POSITIVE_INFINITY)) return "too-many-players";
	if (game === "wherefrom" && present.every((p) => p.canton === null)) return "needs-canton";
	if (game === "cliche" && model !== undefined && !hasLogprobs(model)) return "needs-logprobs";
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
