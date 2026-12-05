import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * A filter, backdrop-filter, transform, perspective, contain or will-change on an ancestor makes it the
 * containing block of every `position: fixed` descendant, so sheets, toasts and the reaction layer end up
 * positioned against a header or card instead of the screen. Overlays therefore render through `Overlay`
 * (a portal to the body), and no style may apply such a property to the page frame itself.
 */
const CLIENT = join(__dirname, "../src/client");

function files(dir: string, ext: string): string[] {
	return readdirSync(dir).flatMap((name) => {
		const path = join(dir, name);
		return statSync(path).isDirectory() ? files(path, ext) : path.endsWith(ext) ? [path] : [];
	});
}

/** Files that may hold fixed-position markup: the portal itself, scenery behind the page, and the dock that pins itself on a phone lying on its side. */
const FIXED_ALLOWED = ["ui/feedback.tsx", "ui/Backdrop.tsx", "games/kit.tsx"];

describe("fixed overlays", () => {
	it("are declared only where they are portalled or sit outside any styled ancestor", () => {
		const offenders = files(CLIENT, ".tsx")
			.filter((f) => /["'\s:`]fixed[\s"'`]/.test(readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, "")))
			.map((f) => f.slice(CLIENT.length + 1))
			.filter((f) => !FIXED_ALLOWED.includes(f));
		expect(offenders).toEqual([]);
	});

	it("Sheet, Toast and ReactionLayer render through Overlay", () => {
		const feedback = readFileSync(join(CLIENT, "ui/feedback.tsx"), "utf8");
		expect(feedback.match(/<Overlay>/g)?.length).toBeGreaterThanOrEqual(2);
		expect(readFileSync(join(CLIENT, "games/kit.tsx"), "utf8")).toMatch(/<Overlay>\s*<div className="pointer-events-none fixed/);
	});
});

const FRAME = /(^|[\s,>])(html|body|#root|\.shell|main)(?=[\s,{:.[>]|$)/;
const CONTAINING = /(^|[\s;{])(filter|backdrop-filter|transform|perspective|contain|will-change|container-type)\s*:/;

describe("page frame in style sheets", () => {
	const sheets = [...files(join(CLIENT, "styles/themes"), ".css"), ...files(join(CLIENT, "styles/chrome"), ".css")];
	it.each(sheets.map((s) => [s.slice(CLIENT.length + 1), s]))(
		"%s keeps the page frame free of containing-block properties",
		(_name, path) => {
			const css = readFileSync(path as string, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
			const bad: string[] = [];
			for (const [, selector, body] of css.matchAll(/([^{}@]+)\{([^{}]*)\}/g)) {
				const targets = (selector as string).split(",").map((s) => s.trim());
				if (targets.some((t) => FRAME.test(t) && !/::?(before|after)/.test(t)) && CONTAINING.test(body as string))
					bad.push((selector as string).trim());
			}
			expect(bad).toEqual([]);
		},
	);
});
