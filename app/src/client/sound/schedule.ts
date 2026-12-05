/**
 * Pure scheduling rules for the music: which mood fits a moment of the game,
 * when it changes next, and where beats and ticks fall. No audio is touched
 * here, so everything can be tested without a browser.
 */
import { BOARD_PHASE } from "../../shared/protocol";

export const MOODS = ["lobby", "question", "tension", "reveal", "scoreboard", "podium"] as const;
export type Mood = (typeof MOODS)[number];

/** Longest stretch at the end of a timed phase that counts as tense. */
export const TENSION_WINDOW_MS = 10_000;
/** How long a reveal holds its chord before the results bed takes over, which then carries on under the scoreboard. */
export const REVEAL_HOLD_MS = 4_000;

/** What the room shows right now. */
export type Moment = { kind: "lobby" } | { kind: "intro" } | { kind: "game"; phase: string; duration: number | null } | { kind: "podium" };

/** Milliseconds left until a server deadline, corrected by the clock skew (server time minus client time). */
export function timeLeft(deadline: number | null, now: number, skew: number): number | null {
	return deadline === null ? null : Math.max(0, deadline - now - skew);
}

/** Tension covers the last ten seconds, but never more than half of a short phase. */
export function tensionWindow(duration: number | null): number {
	return duration === null ? TENSION_WINDOW_MS : Math.min(TENSION_WINDOW_MS, duration / 2);
}

/** The mood for a moment, given the time left in the phase and the time since it began (both in ms). */
export function moodFor(moment: Moment, left: number | null, since: number): Mood {
	switch (moment.kind) {
		case "lobby":
		case "intro":
			return "lobby";
		case "podium":
			return "podium";
		case "game":
			if (moment.phase === BOARD_PHASE) return "scoreboard";
			if (moment.phase === "reveal") return since < REVEAL_HOLD_MS ? "reveal" : "scoreboard";
			if (left !== null && left > 0 && left <= tensionWindow(moment.duration)) return "tension";
			return "question";
	}
}

/** Milliseconds until `moodFor` may answer differently, or null if only a new moment changes it. */
export function nextMoodChange(moment: Moment, left: number | null, since: number): number | null {
	if (moment.kind !== "game") return null;
	if (moment.phase === "reveal") return since < REVEAL_HOLD_MS ? REVEAL_HOLD_MS - since : null;
	if (left === null) return null;
	const window = tensionWindow(moment.duration);
	return left > window ? left - window : null;
}

/** The first step at or after `step` that sits on a grid line: 4 for a beat, 16 for a bar. */
export function nextBoundary(step: number, grid: number): number {
	return Math.ceil(step / grid) * grid;
}

/** Tempo factor while tension builds: 1 at the start of the window, `TENSION_RISE` more at the deadline. */
export const TENSION_RISE = 0.22;
export function tensionTempo(left: number, window: number): number {
	const progress = Math.min(1, Math.max(0, 1 - left / window));
	return 1 + TENSION_RISE * progress;
}

/** Beats of length `base` seconds that fit in `left` seconds while the tempo rises as `tensionTempo` says. */
export function beatsLeft(left: number, base: number, window: number): number {
	if (left <= 0) return 0;
	const tense = Math.min(left, window);
	const area = tense * (1 + TENSION_RISE) - (TENSION_RISE * tense * tense) / (2 * window);
	return (area + (left - tense)) / base;
}

/**
 * Length in seconds of the next beat. The tempo rises toward the deadline, and
 * the beats are scaled a little so that a whole number of them ends exactly on
 * it. After the deadline, or when less than half a beat is left, the beat is
 * as fast as the tension gets.
 */
export function beatToDeadline(left: number, base: number, window: number): number {
	const fastest = base / (1 + TENSION_RISE);
	if (left < base * 0.5) return fastest;
	const exact = beatsLeft(left, base, window);
	const scale = Math.max(1, Math.round(exact)) / exact;
	return base / (tensionTempo(left, window) * scale);
}

/** Sixteenths between clock ticks: every beat at first, every eighth in the last five seconds, every sixteenth in the last two. */
export function tickEvery(left: number): number {
	if (left <= 2) return 1;
	if (left <= 5) return 2;
	return 4;
}
