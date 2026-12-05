import type { CantonCode } from "./cantons";
import type { LocalizedText } from "./locale";

/** Which evidence a day's puzzle is built from. */
export const DAILY_KINDS = ["impostor", "bluff"] as const;
export type DailyKind = (typeof DAILY_KINDS)[number];

export interface DailyOption {
	key: string;
	text: string;
}

/** What everyone sees before answering: no hint of the answer. */
export interface DailyPuzzle {
	day: string;
	number: number;
	kind: DailyKind;
	prompt: string;
	/** The town (impostor) or the dialect (bluff) the prompt comes from. */
	place: string;
	canton: CantonCode | null;
	options: DailyOption[];
}

/** One day of the last week, oldest first. */
export type WeekDay = "right" | "wrong" | "none";

export interface DailyResult {
	choice: string;
	answer: string;
	correct: boolean;
	/** How many players picked each option today, this player included. */
	counts: Record<string, number>;
	total: number;
	best: number;
	week: WeekDay[];
	/** The Apertus model that wrote the round's text, from the evidence row. */
	model: string;
	/** Apertus' own line about the round, when it wrote one. */
	comment: LocalizedText | null;
}

export interface DailyState {
	puzzle: DailyPuzzle;
	/** Consecutive days played, still alive if today or yesterday was played. */
	streak: number;
	result: DailyResult | null;
}

export const OPTION_KEYS = ["A", "B", "C"] as const;
/** Fake or human options shown next to the real one. */
export const DECOYS = OPTION_KEYS.length - 1;

const EPOCH = Date.UTC(2026, 0, 1);
const DAY_MS = 24 * 3600 * 1000;

/** The Swiss calendar day of a moment, as YYYY-MM-DD. */
export function dayKey(ms: number): string {
	return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Zurich" }).format(ms);
}

function dayIndex(day: string): number {
	return Math.round((Date.parse(`${day}T00:00:00Z`) - EPOCH) / DAY_MS);
}

/** Puzzle number: 1 on 1 January 2026. */
export function dayNumber(day: string): number {
	return dayIndex(day) + 1;
}

export function addDays(day: string, n: number): string {
	return new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
}

/** Which kind of evidence a day uses; the two alternate. */
export function kindOf(day: string): DailyKind {
	return DAILY_KINDS[((dayIndex(day) % DAILY_KINDS.length) + DAILY_KINDS.length) % DAILY_KINDS.length] as DailyKind;
}

/** A deterministic random stream for a seed string (FNV-1a into mulberry32). */
export function seeded(seed: string): () => number {
	let h = 2166136261;
	for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
	let a = h >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/** The same item for the same day and candidates, whatever order they arrive in. */
export function pickDaily<T extends string>(day: string, candidates: T[]): T | null {
	if (candidates.length === 0) return null;
	const sorted = [...candidates].sort();
	return sorted[Math.floor(seeded(`pick:${day}`)() * sorted.length)] as T;
}

/** The real text and `DECOYS` of the others, shuffled and lettered; the answer is the real one's key. */
export function lineUp(day: string, real: string, others: string[]): { options: DailyOption[]; answer: string } {
	const random = seeded(`options:${day}`);
	const shuffle = <T>(items: T[]): T[] => {
		const out = [...items];
		for (let i = out.length - 1; i > 0; i--) {
			const j = Math.floor(random() * (i + 1));
			[out[i], out[j]] = [out[j] as T, out[i] as T];
		}
		return out;
	};
	const texts = [real, ...shuffle([...new Set(others)].sort()).slice(0, DECOYS)];
	const options = shuffle(texts).map((text, i) => ({ key: OPTION_KEYS[i] as string, text }));
	return { options, answer: options.find((o) => o.text === real)?.key as string };
}

/** Consecutive days played ending today; a streak that ended yesterday is still alive. */
export function streakOf(played: string[], today: string): { streak: number; best: number } {
	const days = new Set(played);
	let streak = 0;
	let day = days.has(today) ? today : addDays(today, -1);
	while (days.has(day)) {
		streak++;
		day = addDays(day, -1);
	}
	let best = 0;
	let run = 0;
	for (const d of [...days].sort()) {
		run = days.has(addDays(d, -1)) ? run + 1 : 1;
		best = Math.max(best, run);
	}
	return { streak, best };
}

/** The last seven days up to today, oldest first. */
export function weekOf(results: Map<string, boolean>, today: string): WeekDay[] {
	return Array.from({ length: 7 }, (_, i) => {
		const right = results.get(addDays(today, i - 6));
		return right === undefined ? "none" : right ? "right" : "wrong";
	});
}

const SQUARE: Record<WeekDay, string> = { right: "🟩", wrong: "🟥", none: "⬜" };

/** The share grid: results only, never the puzzle. */
export function weekGrid(week: WeekDay[]): string {
	return week.map((d) => SQUARE[d]).join("");
}

/** Milliseconds until the next Swiss midnight, when the next puzzle opens. Exact on daylight-saving days. */
export function msUntilNextDay(now: number): number {
	const today = dayKey(now);
	// The Swiss day changes within 25 hours; find the first millisecond of the next one.
	let lo = now;
	let hi = now + 25 * 3600 * 1000;
	while (hi - lo > 1) {
		const mid = Math.floor((lo + hi) / 2);
		if (dayKey(mid) === today) lo = mid;
		else hi = mid;
	}
	return hi - now;
}
