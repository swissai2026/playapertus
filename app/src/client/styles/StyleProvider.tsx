import { createContext, type ReactNode, useContext, useEffect, useState, useSyncExternalStore } from "react";
import type { Look } from "../../shared/look";
import { useSettings } from "../lib/settings";
import { sound } from "../sound/engine";
import { loadStyle } from "./load";
import { STYLES, type StyleId, type StyleSpec } from "./styles";

const Style = createContext<StyleSpec>(STYLES.fete);

const DARK = window.matchMedia("(prefers-color-scheme: dark)");

function subscribeDark(listener: () => void) {
	DARK.addEventListener("change", listener);
	return () => DARK.removeEventListener("change", listener);
}

/** A look this page shows instead of its own settings: a big screen takes on its host's. */
let borrowed: Look | null = null;
const borrowers = new Set<() => void>();

function subscribeBorrowed(listener: () => void) {
	borrowers.add(listener);
	return () => borrowers.delete(listener);
}

function useBorrowed(): Look | null {
	return useSyncExternalStore(subscribeBorrowed, () => borrowed);
}

/** Show `look` instead of this device's own style and scheme while the caller is mounted. Its saved settings stay untouched. */
export function useBorrowedLook(look: Look | null) {
	const style = look?.style;
	const scheme = look?.scheme;
	useEffect(() => {
		borrowed = style && scheme ? { style, scheme } : null;
		for (const listener of borrowers) listener();
		return () => {
			borrowed = null;
			for (const listener of borrowers) listener();
		};
	}, [style, scheme]);
}

/** The scheme in use: the player's choice, or the system's when they chose "system". */
export function useScheme(): "light" | "dark" {
	const own = useSettings((s) => s.scheme);
	const choice = useBorrowed()?.scheme ?? own;
	const systemDark = useSyncExternalStore(subscribeDark, () => DARK.matches);
	return choice === "system" ? (systemDark ? "dark" : "light") : choice;
}

export function StyleProvider({ children }: { children: ReactNode }) {
	const own = useSettings((s) => s.style);
	const wanted = useBorrowed()?.style ?? own;
	// A style takes over once its stylesheet has arrived, so a switch never shows new layout in old colours.
	const [id, setId] = useState<StyleId>(wanted);
	const scheme = useScheme();
	const effects = useSettings((s) => s.sound);
	const effectsVolume = useSettings((s) => s.soundVolume);
	const musicVolume = useSettings((s) => s.musicVolume);
	const music = useSettings((s) => s.musicOn);
	const spec = STYLES[id];

	useEffect(() => {
		let current = true;
		loadStyle(wanted).then(
			() => current && setId(wanted),
			() => undefined,
		);
		return () => {
			current = false;
		};
	}, [wanted]);

	useEffect(() => {
		const root = document.documentElement;
		root.dataset.style = id;
		root.dataset.scheme = scheme;
		const bg = getComputedStyle(root).getPropertyValue("--s-bg").trim();
		document.querySelector('meta[name="theme-color"]')?.setAttribute("content", bg);
	}, [id, scheme]);

	useEffect(() => {
		sound.configure(spec.sound, { effects, music, effectsVolume, musicVolume });
	}, [spec.sound, effects, music, effectsVolume, musicVolume]);

	useEffect(() => {
		const unlock = () => sound.unlock();
		window.addEventListener("pointerdown", unlock);
		window.addEventListener("keydown", unlock);
		return () => {
			window.removeEventListener("pointerdown", unlock);
			window.removeEventListener("keydown", unlock);
		};
	}, []);

	return <Style.Provider value={spec}>{children}</Style.Provider>;
}

export function useStyle(): StyleSpec {
	return useContext(Style);
}
