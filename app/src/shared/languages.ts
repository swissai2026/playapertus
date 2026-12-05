import { type CantonCode, canton } from "./cantons";
import type { Locale } from "./locale";

/** Languages a player can say they speak. Swiss German is apart from German. */
export const SPOKEN = ["gsw", "de", "fr", "it", "rm", "en"] as const;
export type Spoken = (typeof SPOKEN)[number];

/** How each language is called in itself, so it reads the same in every app language. */
export const SPOKEN_NAMES: Record<Spoken, string> = {
	gsw: "Schwiizerdütsch",
	de: "Deutsch",
	fr: "Français",
	it: "Italiano",
	rm: "Rumantsch",
	en: "English",
};

/** What a person from this canton, using the app in this language, most likely speaks. */
export function defaultLanguages(home: CantonCode | null, locale: Locale): Spoken[] {
	const spoken = new Set<Spoken>([locale]);
	for (const language of home ? canton(home).languages : []) spoken.add(language);
	if (spoken.has("de")) spoken.add("gsw");
	return SPOKEN.filter((language) => spoken.has(language));
}
