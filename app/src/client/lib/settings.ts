import { useSyncExternalStore } from "react";
import type { CantonCode } from "../../shared/cantons";
import type { GameId } from "../../shared/games";
import type { Spoken } from "../../shared/languages";
import { isLocale, type Locale } from "../../shared/locale";
import type { Profile } from "../../shared/protocol";
import { isStyleId, type StyleId } from "../styles/styles";

export const SCHEMES = ["system", "light", "dark"] as const;
export type Scheme = (typeof SCHEMES)[number];

/** Everything this device remembers. Nothing here leaves the device except the profile. */
export interface Settings {
	name: string;
	canton: CantonCode | null;
	locale: Locale;
	/** Languages the player chose; empty until they do. */
	languages: Spoken[];
	share: boolean;
	style: StyleId;
	/** Light or dark palette, independent of the style. */
	scheme: Scheme;
	sound: boolean;
	music: boolean;
	/** The player has gone through the first-time profile sheet. */
	onboarded: boolean;
	/** Games finished on this device; their first-round hints stay hidden. */
	known: GameId[];
}

const KEY = "apertus-party";

function browserLocale(): Locale {
	for (const lang of navigator.languages ?? [navigator.language]) {
		const code = lang.slice(0, 2);
		if (isLocale(code)) return code;
	}
	return "en";
}

function load(): Settings {
	const defaults: Settings = {
		name: "",
		canton: null,
		locale: browserLocale(),
		languages: [],
		share: true,
		style: "fete",
		scheme: "system",
		sound: true,
		music: false,
		onboarded: false,
		known: [],
	};
	try {
		const stored = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Settings>;
		const merged = { ...defaults, ...stored };
		if (!isStyleId(merged.style)) merged.style = defaults.style;
		if (!isLocale(merged.locale)) merged.locale = defaults.locale;
		if (!SCHEMES.includes(merged.scheme)) merged.scheme = defaults.scheme;
		if (!Array.isArray(merged.known)) merged.known = [];
		if (!Array.isArray(merged.languages)) merged.languages = [];
		return merged;
	} catch {
		return defaults;
	}
}

let current: Settings = load();
const listeners = new Set<() => void>();

function persist() {
	localStorage.setItem(KEY, JSON.stringify(current));
}
persist();

export function getSettings(): Settings {
	return current;
}

export function updateSettings(patch: Partial<Settings>) {
	current = { ...current, ...patch };
	persist();
	for (const l of listeners) l();
}

/** Forget the profile this device remembers, for a fresh start. */
export function resetProfile() {
	updateSettings({ name: "", canton: null, languages: [], share: true, onboarded: false });
}

function subscribe(listener: () => void) {
	listeners.add(listener);
	return () => listeners.delete(listener);
}

export function useSettings(): Settings;
export function useSettings<T>(select: (s: Settings) => T): T;
export function useSettings<T>(select?: (s: Settings) => T) {
	return useSyncExternalStore(subscribe, () => (select ? select(current) : current));
}

export function profileOf(s: Settings): Profile {
	return { name: s.name.trim() || "?", canton: s.canton, locale: s.locale, languages: s.languages, share: s.share };
}

window.addEventListener("storage", (e) => {
	if (e.key !== KEY) return;
	current = load();
	for (const l of listeners) l();
});
