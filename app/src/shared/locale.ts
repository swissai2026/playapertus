export const LOCALES = ["en", "fr", "de", "it"] as const;
export type Locale = (typeof LOCALES)[number];

/** A string available in every UI language. */
export type LocalizedText = Record<Locale, string>;

export function isLocale(value: unknown): value is Locale {
	return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}

export function pick(text: LocalizedText, locale: Locale): string {
	return text[locale] || text.en;
}

/** Same text in every language, for content that has no translation. */
export function same(text: string): LocalizedText {
	return { en: text, fr: text, de: text, it: text };
}
