import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { brotliCompressSync } from "node:zlib";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { STYLE_IDS } from "../src/shared/look";

/**
 * Size budgets for what a first visit downloads, measured on a production build in brotli.
 * A failure means a change made the page slower to open: find what grew (`bun scripts/perf.ts`
 * measures the load itself) or, when the growth is worth it, raise the limit here on purpose.
 */
const KIB = 1024;
const BUDGET = {
	/** The main bundle and every chunk it loads before the first screen: React, router, query, motion, the home page and its shell. */
	entryJs: 195 * KIB,
	/** Shared styles: Tailwind utilities and components. No style's own tokens and no font faces. */
	mainCss: 13 * KIB,
	/** One style's tokens, chrome and font faces. */
	styleCss: 5 * KIB,
	/** The font files a style paints its first screen with. */
	styleFonts: 130 * KIB,
};

/** Code that belongs to one route, and must never ride with the first screen of another. */
const ROUTE_CHUNKS = /^(Party|Findings|Daily|Me|Profile|Legal|EmailLink|SwissMap|EvidenceStory)-/;

/** A build outside the project makes wrangler point its deploy redirect at it; the next `vite preview` must find the real build again. */
const REDIRECT = ".wrangler/deploy/config.json";

let dist = "";
let html = "";
let redirect: string | null = null;

const brotli = (file: string) => brotliCompressSync(readFileSync(join(dist, file))).length;
const links = (pattern: RegExp) => [...html.matchAll(pattern)].map((m) => (m[1] as string).replace(/^\//, ""));

beforeAll(() => {
	redirect = existsSync(REDIRECT) ? readFileSync(REDIRECT, "utf8") : null;
	dist = mkdtempSync(join(tmpdir(), "apertus-budget-"));
	execFileSync("npx", ["vite", "build", "--outDir", dist], { stdio: "ignore", env: { ...process.env, NODE_ENV: "production" } });
	dist = join(dist, "client");
	html = readFileSync(join(dist, "index.html"), "utf8");
}, 240_000);

afterAll(() => {
	rmSync(join(dist, ".."), { recursive: true, force: true });
	if (redirect === null) rmSync(REDIRECT, { force: true });
	else writeFileSync(REDIRECT, redirect);
});

describe("first visit budget", () => {
	it("keeps the entry code small", () => {
		const files = [...links(/<script type="module"[^>]*src="([^"]+)"/g), ...links(/<link rel="modulepreload"[^>]*href="([^"]+)"/g)];
		const bytes = files.reduce((sum, file) => sum + brotli(file), 0);
		expect(bytes, `entry JS is ${(bytes / KIB).toFixed(1)} KiB in brotli`).toBeLessThanOrEqual(BUDGET.entryJs);
		const routeCode = files.filter((f) => ROUTE_CHUNKS.test(f.replace("assets/", "")));
		expect(routeCode, "route code in the entry").toEqual([]);
	});

	it("keeps shared styles free of per-style tokens and fonts", () => {
		const [file] = links(/<link rel="stylesheet"[^>]*href="([^"]+)"/g);
		const css = readFileSync(join(dist, file as string), "utf8");
		const bytes = brotli(file as string);
		expect(bytes, `main CSS is ${(bytes / KIB).toFixed(1)} KiB in brotli`).toBeLessThanOrEqual(BUDGET.mainCss);
		expect(css).not.toContain("@font-face");
		expect(css).not.toContain("--s-bg:");
	});

	it("gives each style its own stylesheet and fonts", () => {
		const css = JSON.parse(html.match(/const css = (\{.*?\});\n/s)?.[1] as string) as Record<string, string>;
		const fontFiles = JSON.parse(html.match(/const fonts = (\{.*?\});\n/s)?.[1] as string) as Record<string, string[]>;
		expect(Object.keys(css).sort()).toEqual([...STYLE_IDS].sort());
		expect(Object.keys(fontFiles).sort()).toEqual([...STYLE_IDS].sort());
		for (const id of STYLE_IDS) {
			const fonts = fontFiles[id] as string[];
			const sheet = css[id] as string;
			expect(sheet, `${id} stylesheet`).toMatch(new RegExp(`^assets/${id}-`));
			const cssBytes = brotli(sheet);
			expect(cssBytes, `${id} CSS is ${(cssBytes / KIB).toFixed(1)} KiB`).toBeLessThanOrEqual(BUDGET.styleCss);
			const fontBytes = fonts.reduce((sum, f) => sum + readFileSync(join(dist, f)).length, 0);
			expect(fontBytes, `${id} first-paint fonts are ${(fontBytes / KIB).toFixed(0)} KiB`).toBeLessThanOrEqual(BUDGET.styleFonts);
			expect(fonts.length, `${id} preloads fonts`).toBeGreaterThan(0);
		}
	});
});
