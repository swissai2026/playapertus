/**
 * Paints the mark into every static brand asset: the favicon, the app icons and the README logo.
 * Run it after changing src/shared/mark.ts; the outputs are committed.
 *
 *   bun scripts/icons.ts
 */
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { initWasm, Resvg } from "@resvg/resvg-wasm";
import { MARK } from "../src/shared/mark";

/** The "fete" style's palette, which the brand wears outside the app. */
const C = { paper: "#fbf3e4", ink: "#1f1b2e", coral: "#ff5a36", cross: "#fff", night: "#0c0a12", cream: "#fbf3e4" };

/** The mark's paths with colours left to classes, so one drawing serves the light and dark favicon. */
function mark(): string {
	const o = MARK.shadowOffset;
	return `<g transform="${MARK.tilt}" stroke-width="${MARK.outline}" stroke-linejoin="round">
		<path class="shadow" d="${MARK.bubble}" transform="translate(${o} ${o})"/>
		<path class="bubble" d="${MARK.bubble}"/>
		<path class="cross" d="${MARK.cross}" transform="${MARK.crossTilt}"/>
	</g>
	<g class="talk" fill="none" stroke-width="${MARK.talkWidth}" stroke-linecap="round">${MARK.talk.map((d) => `<path d="${d}"/>`).join("")}</g>`;
}

const style = (ink: string, shadow: string) =>
	`.shadow{fill:${shadow};stroke:${shadow}}.bubble{fill:${C.coral};stroke:${ink}}.cross{fill:${C.cross}}.talk{stroke:${ink}}`;

/** The drawing's visual centre, so framed icons sit balanced around the bubble and its talk lines. */
const CENTER = { x: 292, y: 254 };

/** The mark on a paper ground: a framed rounded tile, or a full square the platform crops itself. */
function icon(kind: "tile" | "full", scale: number): string {
	const ground =
		kind === "tile"
			? `<rect x="14" y="14" width="484" height="484" rx="112" fill="${C.paper}" stroke="${C.ink}" stroke-width="20"/>`
			: `<rect width="512" height="512" fill="${C.paper}"/>`;
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><style>${style(C.ink, C.ink)}</style>${ground}
	<g transform="translate(256 256) scale(${scale}) translate(${-CENTER.x} ${-CENTER.y})">${mark()}</g></svg>`;
}

/** The favicon follows the browser: ink outline on light tabs, cream outline on dark ones. */
const favicon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><style>${style(C.ink, C.ink)}@media (prefers-color-scheme:dark){${style(C.cream, C.night)}}</style>${mark()}</svg>
`;

const require = createRequire(import.meta.url);
await initWasm(readFileSync(require.resolve("@resvg/resvg-wasm/index_bg.wasm")));
const png = (svg: string, size: number) => new Resvg(svg, { fitTo: { mode: "width", value: size } }).render().asPng();

const tile = icon("tile", 0.8);
const outputs: [string, Uint8Array | string][] = [
	["public/favicon.svg", favicon],
	["public/icons/icon-192.png", png(tile, 192)],
	["public/icons/icon-512.png", png(tile, 512)],
	["public/icons/apple-touch-icon.png", png(icon("full", 0.8), 180)],
	// Maskable icons are cropped to a circle as small as 80% of the side, so the mark keeps clear of it.
	["public/icons/icon-maskable.png", png(icon("full", 0.62), 512)],
	["../assets/readme/logo.png", png(tile, 512)],
];
for (const [path, data] of outputs) writeFileSync(path, data);
console.log(`icons: ${outputs.map(([p]) => p).join(", ")}`);
