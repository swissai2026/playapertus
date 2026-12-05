import type { z } from "zod";
import type { CantonCode } from "../shared/cantons";
import type { Evidence } from "../shared/evidence";
import type { GameId } from "../shared/games";
import type { Spoken } from "../shared/languages";
import type { Level } from "../shared/levels";
import type { Locale } from "../shared/locale";
import type { Apertus } from "./apertus";

/** How a player stood against Apertus in a round; the end card counts them. */
export type Versus = "caught" | "fooled";

/** A human player as a game sees it. */
export interface GamePlayer {
	id: string;
	name: string;
	canton: CantonCode | null;
	locale: Locale;
	/** What the player speaks: their choice, or the guess from canton and app language. */
	languages: Spoken[];
	share: boolean;
	/** Has a live connection right now. Away players keep their place and score. */
	connected: boolean;
}

/** Who a view is rendered for: a player id, or the shared big screen. */
export type Viewer = string | null;

export type EvidenceDraft = Omit<Evidence, "id" | "party" | "createdAt" | "model" | "game">;

/** What may still change on evidence after it was emitted (late model analysis). */
export type EvidencePatch = Partial<Pick<Evidence, "reason" | "detail">>;

/**
 * Everything a game may do besides changing its own state. The room
 * implements it; games stay synchronous and testable.
 */
export interface GameContext<S> {
	readonly now: number;
	readonly apertus: Apertus;
	/** What the host picked for this game. */
	readonly level: Level;
	/** Players connected right now. */
	players(): GamePlayer[];
	/** Any player of the party, including those briefly away. */
	player(id: string): GamePlayer | undefined;
	random(): number;
	/** End the current phase at now + ms; the room then calls `timeout`. */
	deadline(ms: number | null): void;
	award(playerId: string, points: number): void;
	/** Points for Apertus as a player, shown on the podium. */
	awardApertus(points: number): void;
	/** A player caught Apertus out (found it, or was right where it was wrong), or fooled it (it was wrong because of them). */
	versus(playerId: string, outcome: Versus): void;
	/** Record evidence now; returns its id so a later analysis can amend it. */
	emit(evidence: EvidenceDraft): string;
	amend(evidenceId: string, patch: EvidencePatch): void;
	/**
	 * Run async work (usually an Apertus call). When it settles, `apply`
	 * receives the game's state at that moment. Results that arrive after
	 * the game ended are dropped.
	 */
	spawn<R>(
		work: () => Promise<R>,
		apply: (state: S, result: R, ctx: GameContext<S>) => S,
		fail: (state: S, error: unknown, ctx: GameContext<S>) => S,
	): void;
}

export interface GameServer<S, A> {
	id: GameId;
	actions: z.ZodType<A>;
	start(ctx: GameContext<S>): S;
	act(state: S, playerId: string, action: A, ctx: GameContext<S>): S;
	/** The phase deadline passed, or the host skipped. */
	timeout(state: S, ctx: GameContext<S>): S;
	/** Someone connected, joined or dropped; a phase may now be complete. */
	roster?(state: S, ctx: GameContext<S>): S;
	round(state: S): number;
	/** Rounds in this game, when it depends on the players (defaults to the game's metadata). */
	rounds?(state: S): number;
	/** Name of the current phase, for clients (transitions, sounds). */
	phase(state: S): string;
	finished(state: S): boolean;
	view(state: S, viewer: Viewer, ctx: GameContext<S>): unknown;
}

// biome-ignore lint/suspicious/noExplicitAny: registry holds heterogeneous games
export type AnyGameServer = GameServer<any, any>;

export function shuffle<T>(items: readonly T[], random: () => number): T[] {
	const a = [...items];
	for (let i = a.length - 1; i > 0; i--) {
		const j = Math.floor(random() * (i + 1));
		[a[i], a[j]] = [a[j] as T, a[i] as T];
	}
	return a;
}

export function sample<T>(items: readonly T[], random: () => number): T {
	if (items.length === 0) throw new Error("sample from empty list");
	return items[Math.floor(random() * items.length)] as T;
}

/** Small seeded PRNG so a room's rounds are reproducible in tests. */
export function mulberry32(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}
