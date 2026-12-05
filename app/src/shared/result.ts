import { GAME_IDS, type GameId } from "./games";
import { isLocale, type Locale } from "./locale";

/** What a podium share link says. It only draws a picture, so it carries a first name and nothing else personal. */
export interface SharedResult {
	game: GameId;
	place: number;
	of: number;
	beat: boolean;
	locale: Locale;
	name: string;
}

const NAME_MAX = 20;
const MAX_PLAYERS = 99;

export function cleanName(name: string): string {
	// biome-ignore lint/suspicious/noControlCharactersInRegex: control characters are exactly what is removed
	return name.replace(/[\u0000-\u001f\u007f<>&"]/g, "").replace(/\s+/g, " ").trim().slice(0, NAME_MAX);
}

/** The path segment after `/r/`, such as `bluff-2-5-1-fr-Leo`. */
export function encodeResult(r: SharedResult): string {
	return [r.game, r.place, r.of, r.beat ? 1 : 0, r.locale, encodeURIComponent(cleanName(r.name))].join("-");
}

/** Tolerant on purpose: anything odd is clamped, only an unknown game makes the link meaningless. */
export function decodeResult(code: string): SharedResult | null {
	const [game, place, of, beat, locale, ...rest] = code.split("-");
	if (!GAME_IDS.includes(game as GameId)) return null;
	const total = clamp(Number(of), 1, MAX_PLAYERS);
	let name = rest.join("-");
	try {
		name = decodeURIComponent(name);
	} catch {}
	return {
		game: game as GameId,
		place: clamp(Number(place), 1, total),
		of: total,
		beat: beat === "1",
		locale: isLocale(locale) ? locale : "en",
		name: cleanName(name),
	};
}

function clamp(n: number, min: number, max: number): number {
	return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : min;
}
