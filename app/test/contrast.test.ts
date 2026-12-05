import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Every style must meet WCAG AA in both schemes. Palettes are read straight
 * from the theme CSS: the style's base block, with the other scheme's block
 * layered on top.
 */
const DIR = join(__dirname, "../src/client/styles/themes");
const SCHEMES = ["light", "dark"] as const;

type Rgba = [number, number, number, number];
type Palette = Record<string, string>;

function block(css: string, selector: string): Palette {
	const start = css.indexOf(`${selector} {`);
	if (start < 0) return {};
	const body = css.slice(start, css.indexOf("}", start));
	const vars: Palette = {};
	for (const [, name, value] of body.matchAll(/--s-([a-z-]+):\s*([^;]+);/g)) vars[name as string] = (value as string).trim();
	return vars;
}

function palettes(file: string): Record<(typeof SCHEMES)[number], Palette> {
	const css = readFileSync(join(DIR, file), "utf8");
	const id = file.replace(".css", "");
	const base = block(css, `[data-style="${id}"]`);
	const native = /color-scheme:\s*dark/.test(css.slice(0, css.indexOf("}"))) ? "dark" : "light";
	const other = native === "light" ? "dark" : "light";
	const override = block(css, `[data-scheme="${other}"][data-style="${id}"],\n[data-scheme="${other}"] [data-style="${id}"]`);
	expect(Object.keys(override).length, `${id} has a ${other} palette`).toBeGreaterThan(0);
	const light = native === "light" ? base : { ...base, ...override };
	const dark = native === "dark" ? base : { ...base, ...override };
	return { light: withDefaults(light), dark: withDefaults(dark) };
}

/** Tokens a style may leave out, as the app resolves them. */
function withDefaults(p: Palette): Palette {
	return { "accent-ink": p.accent as string, "on-good": p.bg as string, "on-bad": p.bg as string, ...p };
}

function parse(color: string): Rgba {
	const hex = color.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
	if (hex) {
		const digits = hex[1] as string;
		const n = Number.parseInt(digits.length === 3 ? [...digits].map((d) => d + d).join("") : digits, 16);
		return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 1];
	}
	const rgb = color.match(/^rgb\((\d+) (\d+) (\d+)(?: \/ ([\d.]+))?\)$/);
	if (rgb) return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3]), rgb[4] ? Number(rgb[4]) : 1];
	throw new Error(`unsupported color ${color}`);
}

function over([r, g, b, a]: Rgba, [br, bg, bb]: Rgba): Rgba {
	return [r * a + br * (1 - a), g * a + bg * (1 - a), b * a + bb * (1 - a), 1];
}

function luminance([r, g, b]: Rgba): number {
	const lin = (c: number) => {
		const s = c / 255;
		return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
	};
	return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function ratio(fg: string, bgName: string, p: Palette): number {
	const bg = parse(p.bg as string);
	const back = bgName === "bg" ? bg : over(parse(p[bgName] as string), bg);
	const front = over(parse(p[fg] as string), back);
	const [a, b] = [luminance(front), luminance(back)].sort((x, y) => y - x) as [number, number];
	return (a + 0.05) / (b + 0.05);
}

/**
 * [foreground, background, minimum]: 4.5 for anything read as text (labels in
 * good, links and the active nav in accent, small text on fills), 3 for marks.
 */
const PAIRS: [string, string, number][] = [
	["ink", "bg", 4.5],
	["ink", "surface", 4.5],
	["ink", "raised", 4.5],
	["muted", "bg", 4.5],
	["muted", "surface", 4.5],
	["bad", "surface", 4.5],
	["on-bad", "bad", 4.5],
	["on-good", "good", 4.5],
	["on-sun", "sun", 4.5],
	["good", "surface", 4.5],
	["accent-ink", "bg", 4.5],
	["accent-ink", "surface", 4.5],
	["accent", "surface", 3],
	["bot", "surface", 3],
	["on-accent", "accent", 4.5],
	["on-pop", "pop", 4.5],
	["on-bot", "bot", 4.5],
];

const files = readdirSync(DIR).filter((f) => f.endsWith(".css"));

describe.each(files)("%s", (file) => {
	const byScheme = palettes(file);
	it.each(SCHEMES)("meets WCAG AA in %s", (scheme) => {
		const p = byScheme[scheme];
		const failures = PAIRS.map(([fg, bg, min]) => ({ pair: `${fg} on ${bg}`, ratio: ratio(fg, bg, p), min }))
			.filter((r) => r.ratio < r.min)
			.map((r) => `${r.pair}: ${r.ratio.toFixed(2)} < ${r.min}`);
		expect(failures).toEqual([]);
	});
});
