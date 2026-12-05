import { useSyncExternalStore } from "react";

/** Whether a CSS media query currently matches; lets a layout mount a panel only when it is visible. */
export function useMedia(query: string): boolean {
	return useSyncExternalStore(
		(listener) => {
			const list = window.matchMedia(query);
			list.addEventListener("change", listener);
			return () => list.removeEventListener("change", listener);
		},
		() => window.matchMedia(query).matches,
	);
}
