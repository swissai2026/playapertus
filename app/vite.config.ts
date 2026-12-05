import { cloudflare } from "@cloudflare/vite-plugin";
import babel from "@rolldown/plugin-babel";
import tailwindcss from "@tailwindcss/vite";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

/** Routes whose code the page can fetch beside the main bundle, by the start of their path, and the chunk each one renders from. */
const ROUTE_CHUNKS: Record<string, string> = { "/p": "Party", "/atlas": "Atlas", "/daily": "Daily", "/me": "Me", "/u": "Profile" };
const LOCALE_CHUNKS = ["de", "fr", "it"];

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
 * A style's stylesheet and fonts are found only after the main bundle runs, which paints late and shifts the layout.
 * The page asks for just the stylesheet and faces of the style the visitor saved, before the first paint.
 * The stylesheet is written into the parsed document, so it blocks the first paint like any head stylesheet.
 * The code of the route being opened and of the saved language is fetched beside the main bundle, not after it runs.
 */
function preloadFirstPaint(): Plugin {
	return {
		name: "preload-first-paint",
		transformIndexHtml: {
			order: "post",
			handler(html, ctx) {
				if (!ctx.bundle) return html;
				const files = Object.keys(ctx.bundle);
				const byStyle = Object.fromEntries(
					Object.entries(FIRST_PAINT_FONTS).map(([style, prefixes]) => [
						style,
						{
							css: files.find((f) => new RegExp(`^assets/${style}-[\\w-]{8}\\.css$`).test(f)),
							fonts: prefixes.flatMap((prefix) => files.filter((f) => f.startsWith(`assets/${prefix}`) && f.endsWith(".woff2"))),
						},
					]),
				);
				const chunks = Object.values(ctx.bundle).filter((c) => c.type === "chunk");
				const closure = (root: string, seen = new Set<string>()) => {
					if (seen.has(root)) return seen;
					seen.add(root);
					for (const dep of chunks.find((c) => c.fileName === root)?.imports ?? []) closure(dep, seen);
					return seen;
				};
				const entry = closure(ctx.chunk?.fileName ?? "");
				const lazy = (name: string) =>
					[...closure(chunks.find((c) => c.name === name)?.fileName ?? "")].filter((f) => !entry.has(f) && files.includes(f));
				const routes = Object.fromEntries(Object.entries(ROUTE_CHUNKS).map(([path, name]) => [path, lazy(name)]));
				const locales = Object.fromEntries(LOCALE_CHUNKS.map((locale) => [locale, lazy(locale)]));
				const saved = `const saved = (() => { try { return JSON.parse(localStorage.getItem("apertus-party") || "{}"); } catch { return {}; } })();
	const id = ${JSON.stringify(Object.keys(byStyle))}.includes(saved.style) ? saved.style : "fete";`;
				// Fetches start before the main bundle's own, so fonts and route code are not queued behind it.
				const preloads = `{
	${saved}
	const routes = ${JSON.stringify(routes)};
	const locales = ${JSON.stringify(locales)};
	const fonts = ${JSON.stringify(Object.fromEntries(Object.entries(byStyle).map(([style, { fonts }]) => [style, fonts])))};
	const route = Object.keys(routes).find((path) => location.pathname === path || location.pathname.startsWith(path + "/"));
	const add = (attrs) => document.head.append(Object.assign(document.createElement("link"), attrs));
	for (const file of fonts[id]) add({ rel: "preload", as: "font", type: "font/woff2", crossOrigin: "anonymous", href: "/" + file });
	for (const file of [...(routes[route] ?? []), ...(locales[saved.locale] ?? [])]) add({ rel: "modulepreload", crossOrigin: "", href: "/" + file });
}`;
				const stylesheet = `{
	${saved}
	const css = ${JSON.stringify(Object.fromEntries(Object.entries(byStyle).map(([style, { css }]) => [style, css])))};
	document.write('<link rel="stylesheet" crossorigin href="/' + css[id] + '" data-style-pack="' + id + '">');
}`;
				return {
					html: html.replace('<script type="module"', `<script>${preloads}</script>\n\t\t<script type="module"`),
					tags: [{ tag: "script", children: stylesheet, injectTo: "head" }],
				};
			},
		},
	};
}

export default defineConfig({
	plugins: [
		react(),
		babel({ presets: [reactCompilerPreset()] }),
		tailwindcss(),
		preloadFirstPaint(),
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
