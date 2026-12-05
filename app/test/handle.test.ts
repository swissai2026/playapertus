import { describe, expect, it } from "vitest";
import { handleProblem, normalizeHandle } from "../src/shared/handle";

describe("handles", () => {
	it("normalizes what people type", () => {
		expect(normalizeHandle("  @Leo_42 ")).toBe("leo_42");
	});

	it("accepts short plain names and refuses the rest", () => {
		expect(handleProblem("leo")).toBeNull();
		expect(handleProblem("grosi_heidi_1950")).toBeNull();
		expect(handleProblem("lo")).toBe("format");
		expect(handleProblem("léa")).toBe("format");
		expect(handleProblem("a".repeat(21))).toBe("format");
		expect(handleProblem("apertus")).toBe("reserved");
		expect(handleProblem("xx_merde_xx")).toBe("blocked");
	});
});
