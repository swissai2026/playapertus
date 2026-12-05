/** What the host picks for a game. Mixed is an easy opener and a hard last round. */
export const LEVELS = ["easy", "mixed", "expert"] as const;
export type Level = (typeof LEVELS)[number];
export const DEFAULT_LEVEL: Level = "mixed";

/** How hard one round is, for the room that plays it. */
export const ROUND_LEVELS = ["easy", "medium", "hard"] as const;
export type RoundLevel = (typeof ROUND_LEVELS)[number];

export function isLevel(value: unknown): value is Level {
	return typeof value === "string" && (LEVELS as readonly string[]).includes(value);
}

/**
 * The level of each round. Easy is easy throughout; expert starts at medium
 * and then stays hard; mixed opens easy, stays at medium and ends hard.
 */
export function roundLevels(level: Level, rounds: number): RoundLevel[] {
	return Array.from({ length: rounds }, (_, i): RoundLevel => {
		if (level === "easy") return "easy";
		if (level === "expert") return i === 0 ? "medium" : "hard";
		if (rounds === 1) return "medium";
		return i === 0 ? "easy" : i === rounds - 1 ? "hard" : "medium";
	});
}

/** The one level a game without a ramp records: easy, medium or hard for the host's choice. */
export function gameLevel(level: Level): RoundLevel {
	return level === "easy" ? "easy" : level === "mixed" ? "medium" : "hard";
}
