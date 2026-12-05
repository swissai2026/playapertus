import { describe, expect, it } from "vitest";
import { decodeResult, encodeResult } from "../src/shared/result";
import { metaTags, pageMeta } from "../src/shared/seo";

describe("shared results", () => {
	it("round-trips a result, name included", () => {
		const r = { game: "bluff", place: 2, of: 5, beat: true, locale: "fr", name: "Léo B." } as const;
		expect(decodeResult(encodeResult(r))).toEqual(r);
	});

	it("tolerates tampering by clamping, and rejects only an unknown game", () => {
		expect(decodeResult("bluff-99-3-1-xx-<b>Eve</b>")).toEqual({
			game: "bluff",
			place: 3,
			of: 3,
			beat: true,
			locale: "en",
			name: "bEve/b",
		});
		expect(decodeResult("nope-1-2-1-en-A")).toBeNull();
		expect(decodeResult("bluff")?.of).toBe(1);
	});

	it("keeps names short", () => {
		expect(decodeResult(`bluff-1-2-1-en-${"x".repeat(80)}`)?.name).toHaveLength(20);
	});
});

describe("page meta", () => {
	it("hides private pages from search", () => {
		expect(pageMeta("/me", "en").noindex).toBe(true);
		expect(pageMeta("/p/ABCD", "en").noindex).toBe(true);
		expect(pageMeta("/nowhere", "en").noindex).toBe(true);
		expect(pageMeta("/findings", "en").noindex).toBe(false);
	});

	it("points profiles and result links at their own card", () => {
		expect(pageMeta("/u/Lea_ge14", "de").image).toBe("/og/u/lea_ge14.png?l=de");
		expect(pageMeta("/r/bluff-1-4-1-en-Ann", "en").image).toBe("/og/r/bluff-1-4-1-en-Ann.png");
	});

	it("writes absolute urls", () => {
		const tags = metaTags(pageMeta("/findings", "en"), "https://example.org", "en");
		expect(tags.find((t) => t.id === "og:image")?.value).toBe("https://example.org/og/findings.png");
		expect(tags.find((t) => t.id === "canonical")?.value).toBe("https://example.org/findings");
	});
});
