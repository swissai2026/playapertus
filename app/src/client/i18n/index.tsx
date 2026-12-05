import { createContext, type ReactNode, useContext, useEffect, useReducer } from "react";
import { type CantonCode, canton } from "../../shared/cantons";
import { type Locale, pick } from "../../shared/locale";
import { useSettings } from "../lib/settings";
import { en, type Messages } from "./en";

/** English ships with the app; the other languages load when someone reads them. */
const LOADERS: Record<Exclude<Locale, "en">, () => Promise<Messages>> = {
	fr: () => import("./fr").then((m) => m.fr),
	de: () => import("./de").then((m) => m.de),
	it: () => import("./it").then((m) => m.it),
};
const loaded: Partial<Record<Locale, Messages>> = { en };
const pending = new Map<Locale, Promise<Messages>>();

export function loadMessages(locale: Locale): Promise<Messages> {
	const ready = loaded[locale];
	if (ready) return Promise.resolve(ready);
	if (locale === "en") return Promise.resolve(en);
	let load = pending.get(locale);
	if (!load) {
		load = LOADERS[locale]().then((messages) => {
			loaded[locale] = messages;
			return messages;
		});
		pending.set(locale, load);
	}
	return load;
}

/** A language's name in the reader's language, from its tag ("gsw" reads "Schweizerdeutsch" in German). */
export function languageLabel(tag: string, locale: Locale): string {
	const name = new Intl.DisplayNames([locale], { type: "language" }).of(tag);
	return name && name !== tag ? name : (SWISS_LANGUAGES[tag]?.[locale] ?? tag);
}

/** Names for the Swiss languages that trimmed browser ICU data leaves out. */
const SWISS_LANGUAGES: Record<string, Record<Locale, string>> = {
	gsw: { en: "Swiss German", fr: "suisse allemand", de: "Schweizerdeutsch", it: "svizzero tedesco" },
	rm: { en: "Romansh", fr: "romanche", de: "Rätoromanisch", it: "romancio" },
};

export const LOCALE_NAMES: Record<Locale, string> = {
	en: "English",
	fr: "Français",
	de: "Deutsch",
	it: "Italiano",
};

const I18n = createContext<{ t: Messages; locale: Locale }>({ t: en, locale: "en" });

/**
 * The messages for a locale once loaded; until then whatever the surrounding
 * tree already reads, so switching language never blanks or remounts the page.
 */
function useLocaleValue(locale: Locale): { t: Messages; locale: Locale } {
	const outer = useContext(I18n);
	const [, rerender] = useReducer((n: number) => n + 1, 0);
	const t = loaded[locale];
	useEffect(() => {
		if (!t) void loadMessages(locale).then(rerender);
	}, [locale, t]);
	return t ? { t, locale } : outer;
}

export function I18nProvider({ children }: { children: ReactNode }) {
	const value = useLocaleValue(useSettings((s) => s.locale));
	useEffect(() => {
		document.documentElement.lang = value.locale;
	}, [value.locale]);
	return <I18n.Provider value={value}>{children}</I18n.Provider>;
}

/** Show a part of the page in another language, e.g. the big screen in the table's language. */
export function LocaleScope({ locale, children }: { locale: Locale; children: ReactNode }) {
	return <I18n.Provider value={useLocaleValue(locale)}>{children}</I18n.Provider>;
}

export function useT(): Messages {
	return useContext(I18n).t;
}

export function useLocale(): Locale {
	return useContext(I18n).locale;
}

/** A canton's name in the reader's language. */
export function useCantonName(): (code: CantonCode) => string {
	const locale = useLocale();
	return (code) => pick(canton(code).name, locale);
}

export function useFormat() {
	const locale = useLocale();
	const tag = `${locale}-CH`;
	return {
		number: (n: number) => new Intl.NumberFormat(tag).format(n),
		percent: (n: number) => new Intl.NumberFormat(tag, { style: "percent", maximumFractionDigits: 0 }).format(n),
		/** A model probability: two significant digits, so small ones never read as 0%. */
		probability: (p: number) =>
			p < 0.01
				? `<${new Intl.NumberFormat(tag, { style: "percent" }).format(0.01)}`
				: new Intl.NumberFormat(tag, { style: "percent", maximumSignificantDigits: 2 }).format(p),
		compact: (n: number) => new Intl.NumberFormat(tag, { notation: "compact" }).format(n),
		date: (t: number) => new Intl.DateTimeFormat(tag, { dateStyle: "medium" }).format(t),
		time: (t: number) => new Intl.DateTimeFormat(tag, { timeStyle: "short" }).format(t),
		relative: (t: number) => {
			const rtf = new Intl.RelativeTimeFormat(tag, { numeric: "auto" });
			const s = (t - Date.now()) / 1000;
			if (Math.abs(s) < 60) return rtf.format(Math.round(s), "second");
			if (Math.abs(s) < 3600) return rtf.format(Math.round(s / 60), "minute");
			if (Math.abs(s) < 86400) return rtf.format(Math.round(s / 3600), "hour");
			return rtf.format(Math.round(s / 86400), "day");
		},
	};
}
