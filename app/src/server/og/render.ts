import bagelFont from "@fontsource/bagel-fat-one/files/bagel-fat-one-latin-400-normal.woff?inline";
import { initWasm, Resvg } from "@resvg/resvg-wasm";
import resvgWasm from "@resvg/resvg-wasm/index_bg.wasm?module";
import type { ReactNode } from "react";
import satori, { init } from "satori/wasm";
import initYoga from "yoga-wasm-web";
import yogaWasm from "yoga-wasm-web/dist/yoga.wasm?module";

export const CARD_WIDTH = 1200;
export const CARD_HEIGHT = 630;

let ready: Promise<ArrayBuffer> | undefined;

/** Starts the layout and rasterizer engines once per isolate and decodes the one embedded font. */
function engines(): Promise<ArrayBuffer> {
	ready ??= (async () => {
		init(await initYoga(yogaWasm));
		await initWasm(resvgWasm);
		const base64 = bagelFont.slice(bagelFont.indexOf(",") + 1);
		return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)).buffer;
	})();
	ready.catch(() => {
		ready = undefined;
	});
	return ready;
}

/** Lays a card out as SVG, then rasterizes it to a 1200x630 PNG. */
export async function renderPng(card: ReactNode): Promise<Uint8Array<ArrayBuffer>> {
	const font = await engines();
	const svg = await satori(card, {
		width: CARD_WIDTH,
		height: CARD_HEIGHT,
		fonts: [{ name: "Bagel Fat One", data: font, weight: 400, style: "normal" }],
	});
	return new Uint8Array(new Resvg(svg, { fitTo: { mode: "width", value: CARD_WIDTH } }).render().asPng());
}
