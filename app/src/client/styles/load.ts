import { STYLE_IDS, type StyleId } from "./styles";

/** Each style's tokens, chrome and font faces are one stylesheet, fetched when the style is first needed. */
const packs = import.meta.glob("./packs/*.css");

const loading = new Map<StyleId, Promise<void>>();

// The page head already holds the pack of the style the visitor saved (see index.html and vite.config.ts).
for (const link of document.querySelectorAll<HTMLLinkElement>("link[data-style-pack]")) {
	loading.set(link.dataset.stylePack as StyleId, Promise.resolve());
}

/** Resolves once the stylesheet of `id` applies. Asking again, or ahead of time, costs nothing. */
export function loadStyle(id: StyleId): Promise<void> {
	let pack = loading.get(id);
	if (!pack) {
		pack = (packs[`./packs/${id}.css`]?.() ?? Promise.resolve()).then(
			() => undefined,
			(error) => {
				loading.delete(id);
				throw error;
			},
		);
		loading.set(id, pack);
	}
	return pack;
}

/** Every style, for screens that preview them all side by side. */
export function loadAllStyles(): Promise<unknown> {
	return Promise.all(STYLE_IDS.map(loadStyle));
}
