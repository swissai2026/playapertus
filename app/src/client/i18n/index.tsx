import { createContext, type ReactNode, useContext, useEffect } from "react";
import { type CantonCode, canton } from "../../shared/cantons";
import { type Locale, pick } from "../../shared/locale";
import { useSettings } from "../lib/settings";
import { de } from "./de";
import { en, type Messages } from "./en";
import { fr } from "./fr";
import { it } from "./it";

export const MESSAGES: Record<Locale, Messages> = { en, fr, de, it };

/** A language's name in the reader's language, from its tag ("gsw" reads "Schweizerdeutsch" in German). */
export function languageLabel(tag: string, locale: Locale): string {
	return new Intl.DisplayNames([locale], { type: "language" }).of(tag) ?? tag;
}

export const LOCALE_NAMES: Record<Locale, string> = {
	en: "English",
	fr: "Français",
	de: "Deutsch",
	it: "Italiano",
};

const I18n = createContext<{ t: Messages; locale: Locale }>({ t: en, locale: "en" });

export function I18nProvider({ children }: { children: ReactNode }) {
	const locale = useSettings((s) => s.locale);
	useEffect(() => {
		document.documentElement.lang = locale;
	}, [locale]);
	return <I18n.Provider value={{ t: MESSAGES[locale], locale }}>{children}</I18n.Provider>;
}

/** Show a part of the page in another language, e.g. the big screen in the table's language. */
export function LocaleScope({ locale, children }: { locale: Locale; children: ReactNode }) {
	return <I18n.Provider value={{ t: MESSAGES[locale], locale }}>{children}</I18n.Provider>;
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
