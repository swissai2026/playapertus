import { createContext, type ReactNode, useContext, useEffect, useSyncExternalStore } from "react";
import { useSettings } from "../lib/settings";
import { sound } from "../sound/engine";
import { STYLES, type StyleSpec } from "./styles";

const Style = createContext<StyleSpec>(STYLES.fete);

const DARK = window.matchMedia("(prefers-color-scheme: dark)");

function subscribeDark(listener: () => void) {
	DARK.addEventListener("change", listener);
	return () => DARK.removeEventListener("change", listener);
}

/** The scheme in use: the player's choice, or the system's when they chose "system". */
export function useScheme(): "light" | "dark" {
	const choice = useSettings((s) => s.scheme);
	const systemDark = useSyncExternalStore(subscribeDark, () => DARK.matches);
	return choice === "system" ? (systemDark ? "dark" : "light") : choice;
}

export function StyleProvider({ children }: { children: ReactNode }) {
	const id = useSettings((s) => s.style);
	const scheme = useScheme();
	const soundOn = useSettings((s) => s.sound);
	const musicOn = useSettings((s) => s.music);
	const spec = STYLES[id];

	useEffect(() => {
		const root = document.documentElement;
		root.dataset.style = id;
		root.dataset.scheme = scheme;
		const bg = getComputedStyle(root).getPropertyValue("--s-bg").trim();
		document.querySelector('meta[name="theme-color"]')?.setAttribute("content", bg);
	}, [id, scheme]);

	useEffect(() => {
		sound.configure(spec.sound, soundOn, musicOn);
	}, [spec.sound, soundOn, musicOn]);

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
