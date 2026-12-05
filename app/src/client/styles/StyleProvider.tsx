import { createContext, type ReactNode, useContext, useEffect } from "react";
import { useSettings } from "../lib/settings";
import { sound } from "../sound/engine";
import { STYLES, type StyleSpec } from "./styles";

const Style = createContext<StyleSpec>(STYLES.fete);

export function StyleProvider({ children }: { children: ReactNode }) {
	const id = useSettings((s) => s.style);
	const soundOn = useSettings((s) => s.sound);
	const musicOn = useSettings((s) => s.music);
	const spec = STYLES[id];

	useEffect(() => {
		document.documentElement.dataset.style = id;
		document.querySelector('meta[name="theme-color"]')?.setAttribute("content", spec.themeColor);
	}, [id, spec.themeColor]);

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
