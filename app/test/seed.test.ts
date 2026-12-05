import { describe, expect, it } from "vitest";
import traditions from "../data/seed/traditions.json";
import { CLICHES, EXPRESSIONS, PROVERBS, SITUATIONS, type Sourced, TRAPS } from "../src/server/content";
import { CANTONS } from "../src/shared/cantons";
import { LOCALES } from "../src/shared/locale";

/** Every seed entry says where it comes from, under which licence, and whether a person checked it. */
type Entry = Sourced & { id: string; canton?: string | null; cantons?: string[] };
const FILES: Record<string, Entry[]> = {
	situations: SITUATIONS,
	expressions: EXPRESSIONS,
	cliches: CLICHES,
	proverbs: PROVERBS,
	traps: TRAPS,
	traditions,
};
const CODES = new Set<string>(CANTONS.map((c) => c.code));

describe.each(Object.entries(FILES))("%s", (_name, entries) => {
	it("is sourced, licensed and flagged for review", () => {
		const bad = entries.filter(
			(e) =>
				!(e.source === "original" || e.source.startsWith("https://")) ||
				typeof e.licence !== "string" ||
				!e.licence ||
				typeof e.reviewed !== "boolean",
		);
		expect(bad.map((e) => e.id)).toEqual([]);
	});

	it("has unique ids and valid cantons", () => {
		const ids = entries.map((e) => e.id);
		expect(new Set(ids).size).toBe(ids.length);
		const cantons = entries.flatMap((e) => [e.canton ?? null, ...(e.cantons ?? [])]).filter((c) => c !== null);
		expect(cantons.filter((c) => !CODES.has(c))).toEqual([]);
	});
});

describe("localized seed text", () => {
	const missing = (text: Record<string, string>) => LOCALES.filter((l) => !text[l]?.trim());

	it("situations and clichés read in every language", () => {
		const gaps = [...SITUATIONS, ...CLICHES].filter((e) => missing(e.prompt).length).map((e) => e.id);
		expect(gaps).toEqual([]);
	});

	it("every cliché has one blank to fill in each language", () => {
		const gaps = CLICHES.filter((c) => LOCALES.some((l) => c.prompt[l].split("___").length !== 2)).map((c) => c.id);
		expect(gaps).toEqual([]);
	});

	it("expressions have a meaning in every language", () => {
		const gaps = EXPRESSIONS.filter((e) => missing(e.meaning).length).map((e) => e.id);
		expect(gaps).toEqual([]);
	});
});

describe("seed coverage", () => {
	it("every canton has at least two clichés", () => {
		const counts = new Map<string, number>();
		for (const c of CLICHES) if (c.canton) counts.set(c.canton, (counts.get(c.canton) ?? 0) + 1);
		const thin = CANTONS.filter((c) => (counts.get(c.code) ?? 0) < 2).map((c) => c.code);
		expect(thin).toEqual([]);
	});

	it("proverbs cover all four national languages", () => {
		const languages = new Set(PROVERBS.map((p) => p.language));
		expect([...languages].sort()).toEqual(["de", "fr", "it", "rm"]);
	});

	it("situations spread over several topics", () => {
		const topics = new Set(SITUATIONS.map((s) => s.topic));
		expect(topics.size).toBeGreaterThanOrEqual(10);
	});

	it("expressions name a region and carry a source page", () => {
		const bad = EXPRESSIONS.filter((e) => !e.cantons.length || !e.term.trim() || !e.source.startsWith("https://")).map((e) => e.id);
		expect(bad).toEqual([]);
	});

	it("every expression has a tier and every cliché says whether an outsider can answer it", () => {
		expect(EXPRESSIONS.filter((e) => ![0, 1, 2, 3].includes(e.tier)).map((e) => e.id)).toEqual([]);
		expect(CLICHES.filter((c) => typeof c.outsider !== "boolean").map((c) => c.id)).toEqual([]);
	});

	it("tiers spread over every language, and Romansh items are never tier 3 unless from Graubünden", () => {
		const tiers = new Set(EXPRESSIONS.map((e) => `${e.language}${e.tier}`));
		for (const language of ["fr", "gsw", "de", "it", "rm"]) {
			expect(tiers.has(`${language}1`)).toBe(true);
		}
		expect(EXPRESSIONS.filter((e) => e.language === "rm" && e.tier === 3 && !e.cantons.includes("GR")).map((e) => e.id)).toEqual([]);
	});

	it("enough cliché items work for outsiders", () => {
		expect(CLICHES.filter((c) => c.outsider).length).toBeGreaterThanOrEqual(CLICHES.length / 3);
	});

	it("no entry uses an em dash", () => {
		const all = JSON.stringify([SITUATIONS, EXPRESSIONS, CLICHES, PROVERBS, TRAPS, traditions]);
		expect(all).not.toContain("\u2014");
	});
});

describe("trap claims for Sounds Right?", () => {
	const missing = (text: Record<string, string>) => LOCALES.filter((l) => !text[l]?.trim());

	it("has about forty, each with a title, a false claim and the truth in every language", () => {
		expect(TRAPS.length).toBeGreaterThanOrEqual(40);
		const gaps = TRAPS.filter((t) => missing(t.title).length || missing(t.claim).length || missing(t.truth).length).map((t) => t.id);
		expect(gaps).toEqual([]);
	});

	it("never claims what it corrects, and stays short enough for a card", () => {
		const same = TRAPS.filter((t) => LOCALES.some((l) => t.claim[l] === t.truth[l])).map((t) => t.id);
		expect(same).toEqual([]);
		const long = TRAPS.filter((t) => LOCALES.some((l) => t.claim[l].length > 220 || t.truth[l].length > 260)).map((t) => t.id);
		expect(long).toEqual([]);
	});

	it("is original, with a kind, a tier and a known language", () => {
		expect(TRAPS.filter((t) => t.source !== "original").map((t) => t.id)).toEqual([]);
		expect(TRAPS.filter((t) => !["word", "saying", "custom", "place"].includes(t.kind)).map((t) => t.id)).toEqual([]);
		expect(TRAPS.filter((t) => ![0, 1, 2].includes(t.tier)).map((t) => t.id)).toEqual([]);
		expect(TRAPS.filter((t) => t.language !== null && !["gsw", "de", "fr", "it", "rm"].includes(t.language)).map((t) => t.id)).toEqual([]);
	});

	it("covers every kind and every tier, so any room has cards it can judge", () => {
		for (const kind of ["word", "saying", "custom", "place"]) expect(TRAPS.some((t) => t.kind === kind)).toBe(true);
		for (const tier of [0, 1, 2]) expect(TRAPS.some((t) => t.tier === tier)).toBe(true);
	});

	it("does not copy the traditions list", () => {
		const blurbs = new Set(traditions.map((t) => t.blurb_en));
		expect(TRAPS.filter((t) => blurbs.has(t.truth.en) || blurbs.has(t.claim.en)).map((t) => t.id)).toEqual([]);
	});
});
