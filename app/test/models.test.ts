import { afterEach, describe, expect, it, vi } from "vitest";
import { createApertus } from "../src/server/apertus";
import { clientMessageSchema } from "../src/server/schemas";
import { DEFAULT_MODEL, hasLogprobs, isModel, knownModel, MODELS, modelLabel, modelOf, parseModel } from "../src/shared/models";
import { startProblem } from "../src/shared/protocol";

describe("models", () => {
	it("labels the four models by version and size", () => {
		expect(MODELS.map((m) => modelLabel(m.id))).toEqual(["Apertus v1 · 8B", "Apertus v1 · 70B", "Apertus v1.5 · 8B", "Apertus v1.5 · 70B"]);
	});

	it("gives other ids a plain label and the default for a known one", () => {
		expect(modelLabel("fake-apertus")).toBe("fake-apertus");
		expect(modelLabel("swiss-ai/apertus-v2-8b")).toBe("apertus-v2-8b");
		expect(knownModel("fake-apertus")).toBe(DEFAULT_MODEL);
		expect(knownModel("swiss-ai/apertus-8b-instruct")).toBe("swiss-ai/apertus-8b-instruct");
	});

	it("maps version and size to the id and back", () => {
		for (const m of MODELS) {
			expect(modelOf(m.version, m.size)).toBe(m.id);
			expect(parseModel(m.id)).toMatchObject({ version: m.version, size: m.size });
		}
		expect(parseModel("nope")).toBeNull();
		expect(isModel(DEFAULT_MODEL)).toBe(true);
	});

	it("accepts only known models in a start message", () => {
		const start = (model: unknown) => clientMessageSchema.safeParse({ t: "start", game: "impostor", level: "mixed", model }).success;
		expect(start("swiss-ai/apertus-v1.5-8b")).toBe(true);
		expect(start("gpt-4")).toBe(false);
		expect(start(undefined)).toBe(false);
	});
});

describe("games and models", () => {
	const two = [{ canton: null }, { canton: null }];

	it("refuses Cliche on a model without token probabilities", () => {
		expect(hasLogprobs("swiss-ai/apertus-8b-instruct")).toBe(false);
		expect(hasLogprobs("fake-apertus")).toBe(true);
		expect(startProblem("cliche", two, "swiss-ai/apertus-8b-instruct")).toBe("needs-logprobs");
		expect(startProblem("cliche", two, DEFAULT_MODEL)).toBeNull();
		expect(startProblem("bluff", two, "swiss-ai/apertus-8b-instruct")).toBeNull();
	});
});

describe("model choice", () => {
	afterEach(() => vi.unstubAllGlobals());

	const env = { PUBLICAI_API_KEY: "k", PUBLICAI_BASE_URL: "https://api.test/v1", PUBLICAI_USER_AGENT: "t", APERTUS_MODEL: DEFAULT_MODEL };

	async function sentModel(client: ReturnType<typeof createApertus>) {
		const fetchMock = vi.fn(async () => Response.json({ choices: [{ message: { content: "ok" } }] }));
		vi.stubGlobal("fetch", fetchMock);
		await client.chat([{ role: "user", content: "hi" }], { purpose: "test" });
		return JSON.parse((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].body as string).model;
	}

	it("sends the chosen model to the API and records it", async () => {
		const calls: string[] = [];
		const client = createApertus(env, (c) => calls.push(c.model), "swiss-ai/apertus-8b-instruct");
		expect(client.model).toBe("swiss-ai/apertus-8b-instruct");
		expect(await sentModel(client)).toBe("swiss-ai/apertus-8b-instruct");
		expect(calls).toEqual(["swiss-ai/apertus-8b-instruct"]);
	});

	it("uses the deployment default when no model is chosen", async () => {
		expect(await sentModel(createApertus(env))).toBe(DEFAULT_MODEL);
	});
});
