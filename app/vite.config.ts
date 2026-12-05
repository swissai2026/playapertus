import { cloudflare } from "@cloudflare/vite-plugin";
import babel from "@rolldown/plugin-babel";
import tailwindcss from "@tailwindcss/vite";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

/** The latin faces each style paints its first screen with, as file name prefixes. */
const FIRST_PAINT_FONTS: Record<string, string[]> = {
	fete: ["bagel-fat-one-latin-400-normal-", "nunito-latin-wght-normal-"],
	swiss: ["inter-tight-latin-wght-normal-", "instrument-sans-latin-wght-normal-"],
	neon: ["chakra-petch-latin-400-normal-"],
	retro: ["vt323-latin-400-normal-", "space-mono-latin-400-normal-"],
	alpine: ["fraunces-latin-wght-normal-", "instrument-sans-latin-wght-normal-"],
	kiosk: ["anton-latin-400-normal-", "archivo-latin-wght-normal-"],
	chalet: ["young-serif-latin-400-normal-", "lora-latin-wght-normal-"],
	rave: ["unbounded-latin-wght-normal-", "rubik-latin-wght-normal-"],
	post: ["overpass-latin-wght-normal-", "overpass-mono-latin-wght-normal-"],
	riso: ["bricolage-grotesque-latin-wght-normal-", "dm-sans-latin-wght-normal-"],
};

/**
 * Fonts are otherwise found only after the stylesheet is parsed, and swap in late,
 * shifting the layout. The page asks for just the faces of the style the visitor saved.
 */
function preloadFirstPaintFonts(): Plugin {
	return {
		name: "preload-first-paint-fonts",
		transformIndexHtml: {
			order: "post",
			handler(_html, ctx) {
				if (!ctx.bundle) return;
				const files = Object.keys(ctx.bundle);
				const byStyle = Object.fromEntries(
					Object.entries(FIRST_PAINT_FONTS).map(([style, prefixes]) => [
						style,
						prefixes.flatMap((prefix) => files.filter((f) => f.startsWith(`assets/${prefix}`) && f.endsWith(".woff2")).map((f) => `/${f}`)),
					]),
				);
				const code = `for (const href of ${JSON.stringify(byStyle)}[document.documentElement.dataset.style] ?? []) {
	const link = document.createElement("link");
	Object.assign(link, { rel: "preload", as: "font", type: "font/woff2", crossOrigin: "anonymous", href });
	document.head.append(link);
}`;
				return [{ tag: "script", children: code, injectTo: "head" }];
			},
		},
	};
}

export default defineConfig({
	plugins: [
		react(),
		babel({ presets: [reactCompilerPreset()] }),
		tailwindcss(),
		preloadFirstPaintFonts(),
		cloudflare({ persistState: process.env.STATE_DIR ? { path: process.env.STATE_DIR } : true }),
	],
	server: { host: true },
	// Game timers speed up on the test server; real play always runs at 1.
	// The test server can also answer for Apertus instantly with canned replies.
	define: {
		__TIME_SCALE__: JSON.stringify(Number(process.env.TIME_SCALE ?? 1)),
		__FAKE_APERTUS__: JSON.stringify(process.env.FAKE_APERTUS === "1"),
	},
	// Fonts stay separate files: cached on their own and fetched only by the style that uses them.
	build: { assetsInlineLimit: (file) => (/\.woff2?$/.test(file) ? false : undefined) },
	// A second server (tests) keeps its own dependency cache next to its own state.
	cacheDir: process.env.STATE_DIR ? "node_modules/.vite-e2e" : undefined,
});
