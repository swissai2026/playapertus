import type { Apertus, CallRecord, ChatOptions, ChatResult } from "./apertus";

/** Plausible model output for every chat call a game makes, by purpose. */
const REPLIES: Record<string, string> = {
	"impostor.play": "bin grad no im zug, chume glii",
	"impostor.analyse": '{"reason": "too tidy for a phone", "comment": {"en": "Caught!", "fr": "Eh!", "de": "Hoppla!", "it": "Ops!"}}',
	"bluff.guess": '{"pick": "A"}',
	"wherefrom.guess": '{"canton": "ZH", "clues": "Züritüütsch spelling"}',
	"telephone.detect": "gsw",
	"telephone.translate": "Ich bin im Zug, bestell mir ein Bier",
};

const MODEL = "fake-apertus";
const USAGE = { promptTokens: 12, completionTokens: 6, reasoningTokens: 0, cachedTokens: 0 };

function result(text: string, tokens: ChatResult["tokens"] = []): ChatResult {
	return { text, model: MODEL, usage: USAGE, latencyMs: 1, tokens };
}

/** What a raw continuation returns: ranked alternatives for the cliche ranking, a short ending otherwise. */
function continuation(purpose: string): ChatResult {
	if (purpose === "cliche.rank") {
		return result(" slow", [
			{
				token: " slow",
				probability: 0.5,
				top: [
					{ token: " slow", probability: 0.5 },
					{ token: " pun", probability: 0.3 },
					{ token: " the", probability: 0.1 },
				],
			},
		]);
	}
	return result("ctual.", [
		{ token: "ctual", probability: 0.9, top: [] },
		{ token: ".", probability: 0.9, top: [] },
	]);
}

/** An instant stand-in for Apertus that answers from canned text and records each call like the real client. */
export function createFakeApertus(onCall: (record: CallRecord) => void = () => {}): Apertus {
	const answer = (options: ChatOptions, reply: ChatResult): ChatResult => {
		onCall({
			...reply.usage,
			id: crypto.randomUUID(),
			at: Date.now(),
			model: MODEL,
			purpose: options.purpose,
			latencyMs: reply.latencyMs,
			attempts: 1,
			ok: true,
			status: 200,
			error: null,
		});
		return reply;
	};
	return {
		model: MODEL,
		chat: async (_messages, options) => answer(options, result(REPLIES[options.purpose] ?? "ok")),
		complete: async (_prompt, options) => answer(options, continuation(options.purpose)),
	};
}
