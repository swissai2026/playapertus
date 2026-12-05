/** The Apertus models the host can pick, as the Public AI API serves them. */
export const MODEL_VERSIONS = ["v1", "v1.5"] as const;
export type ModelVersion = (typeof MODEL_VERSIONS)[number];

export const MODEL_SIZES = ["8B", "70B"] as const;
export type ModelSize = (typeof MODEL_SIZES)[number];

/** `logprobs` is false where the API returns no token probabilities; Cliche needs them to rank words. */
export const MODELS = [
	{ id: "swiss-ai/apertus-8b-instruct", version: "v1", size: "8B", logprobs: false },
	{ id: "swiss-ai/apertus-70b-instruct", version: "v1", size: "70B", logprobs: true },
	{ id: "swiss-ai/apertus-v1.5-8b", version: "v1.5", size: "8B", logprobs: true },
	{ id: "swiss-ai/apertus-v1.5-70b", version: "v1.5", size: "70B", logprobs: true },
] as const;

/** Whether the API returns token probabilities for this model; any model not in the list is assumed to. */
export function hasLogprobs(id: string): boolean {
	return MODELS.find((m) => m.id === id)?.logprobs ?? true;
}

export type ModelId = (typeof MODELS)[number]["id"];

export const MODEL_IDS = MODELS.map((m) => m.id) as [ModelId, ...ModelId[]];
export const DEFAULT_MODEL: ModelId = "swiss-ai/apertus-v1.5-70b";

export function isModel(value: unknown): value is ModelId {
	return typeof value === "string" && (MODEL_IDS as string[]).includes(value);
}

/** `id` if it is one of the four models, otherwise the default. */
export function knownModel(id: string): ModelId {
	return isModel(id) ? id : DEFAULT_MODEL;
}

/** The model for a version and size. */
export function modelOf(version: ModelVersion, size: ModelSize): ModelId {
	return (MODELS.find((m) => m.version === version && m.size === size) ?? MODELS[3]).id;
}

/** The version and size of a known model id, or null for any other id. */
export function parseModel(id: string): { version: ModelVersion; size: ModelSize } | null {
	return MODELS.find((m) => m.id === id) ?? null;
}

/** "Apertus v1.5 · 70B" for a known model; any other id shows without its provider prefix. */
export function modelLabel(id: string): string {
	const m = parseModel(id);
	return m ? `Apertus ${m.version} · ${m.size}` : id.replace(/^.*\//, "");
}
