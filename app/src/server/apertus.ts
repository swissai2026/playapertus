/**
 * Client for Apertus through the Public AI OpenAI-compatible API.
 * Keeps the key on the server and handles the gateway quirks:
 * a User-Agent is required, and system messages are folded into the
 * first user message because the 70B sometimes rejects them.
 */

import { createFakeApertus } from "./apertus-fake";

/** Set by Vite from the FAKE_APERTUS environment variable; absent when tests import the server directly. */
declare const __FAKE_APERTUS__: boolean | undefined;

export interface ChatMessage {
	role: "system" | "user" | "assistant";
	content: string;
}

export interface ChatOptions {
	/** What the call is for, recorded with its usage (e.g. "impostor.play"). */
	purpose: string;
	maxTokens?: number;
	temperature?: number;
	/** Number of alternatives to return per token. */
	topLogprobs?: number;
	stop?: string[];
	/** Timeout per attempt. */
	timeoutMs?: number;
	/** Total attempts, including the first. */
	attempts?: number;
}

export interface TokenAlternative {
	token: string;
	probability: number;
}

export interface Usage {
	promptTokens: number;
	completionTokens: number;
	reasoningTokens: number;
	cachedTokens: number;
}

export interface ChatResult {
	text: string;
	model: string;
	usage: Usage;
	latencyMs: number;
	/** Alternatives per generated token, when topLogprobs was requested. */
	tokens: { token: string; probability: number; top: TokenAlternative[] }[];
}

/** One request to the model, successful or not, for inference statistics. */
export interface CallRecord extends Usage {
	id: string;
	at: number;
	model: string;
	purpose: string;
	latencyMs: number;
	attempts: number;
	ok: boolean;
	status: number | null;
	error: string | null;
}

export interface Apertus {
	readonly model: string;
	chat(messages: ChatMessage[], options: ChatOptions): Promise<ChatResult>;
	/** Raw text continuation of `prompt`: the model's own next words, with true token probabilities. */
	complete(prompt: string, options: ChatOptions): Promise<ChatResult>;
}

interface Env {
	PUBLICAI_API_KEY: string;
	PUBLICAI_BASE_URL: string;
	PUBLICAI_USER_AGENT: string;
	APERTUS_MODEL: string;
}

interface CompletionResponse {
	model?: string;
	usage?: {
		prompt_tokens?: number;
		completion_tokens?: number;
		prompt_tokens_details?: { cached_tokens?: number } | null;
		completion_tokens_details?: { reasoning_tokens?: number } | null;
	};
	choices?: {
		/** Chat endpoint. */
		message?: { content?: string | null };
		/** Completions endpoint. */
		text?: string;
		logprobs?: {
			/** Chat endpoint. */
			content?: {
				token: string;
				logprob: number;
				top_logprobs?: { token: string; logprob: number }[];
			}[];
			/** Completions endpoint. */
			tokens?: string[];
			token_logprobs?: number[];
			top_logprobs?: Record<string, number>[] | null;
		} | null;
	}[];
}

type Choice = NonNullable<CompletionResponse["choices"]>[number];

function tokensOf(choice: Choice | undefined): ChatResult["tokens"] {
	const lp = choice?.logprobs;
	if (lp?.content) {
		return lp.content.map((t) => ({
			token: t.token,
			probability: Math.exp(t.logprob),
			top: (t.top_logprobs ?? []).map((a) => ({ token: a.token, probability: Math.exp(a.logprob) })),
		}));
	}
	return (lp?.tokens ?? []).map((token, i) => ({
		token,
		probability: Math.exp(lp?.token_logprobs?.[i] ?? Number.NEGATIVE_INFINITY),
		top: Object.entries(lp?.top_logprobs?.[i] ?? {})
			.map(([alt, logprob]) => ({ token: alt, probability: Math.exp(logprob) }))
			.sort((a, b) => b.probability - a.probability),
	}));
}

class ApertusError extends Error {
	constructor(
		message: string,
		readonly status: number | null,
		readonly retryable: boolean,
	) {
		super(message);
	}
}

export function foldSystem(messages: ChatMessage[]): ChatMessage[] {
	const system = messages.filter((m) => m.role === "system").map((m) => m.content);
	const rest = messages.filter((m) => m.role !== "system");
	if (system.length === 0) return rest;
	const firstUser = rest.findIndex((m) => m.role === "user");
	if (firstUser === -1) return [{ role: "user", content: system.join("\n\n") }, ...rest];
	return rest.map((m, i) => (i === firstUser ? { role: "user", content: `${system.join("\n\n")}\n\n${m.content}` } : m));
}

/** Delay before retry number `attempt` (1-based): exponential with full jitter, capped. */
export function backoffMs(attempt: number, random: () => number = Math.random): number {
	return Math.round(Math.min(8000, 400 * 2 ** (attempt - 1)) * (0.5 + random() / 2));
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** A client for `model`, or for the deployment's default model. */
export function createApertus(env: Env, onCall: (record: CallRecord) => void = () => {}, model: string = env.APERTUS_MODEL): Apertus {
	if (typeof __FAKE_APERTUS__ === "boolean" && __FAKE_APERTUS__) return createFakeApertus(onCall, model);

	async function request(path: string, body: Record<string, unknown>, options: ChatOptions): Promise<Omit<ChatResult, "latencyMs">> {
		let res: Response;
		try {
			res = await fetch(`${env.PUBLICAI_BASE_URL}${path}`, {
				method: "POST",
				headers: {
					Authorization: `Bearer ${env.PUBLICAI_API_KEY}`,
					"User-Agent": env.PUBLICAI_USER_AGENT,
					"Content-Type": "application/json",
				},
				body: JSON.stringify({
					model,
					max_tokens: options.maxTokens ?? 200,
					temperature: options.temperature ?? 0.8,
					...(options.stop && { stop: options.stop }),
					...body,
				}),
				signal: AbortSignal.timeout(options.timeoutMs ?? 30_000),
			});
		} catch (error) {
			throw new ApertusError(String(error), null, true);
		}
		if (!res.ok) {
			const retryable = res.status === 408 || res.status === 429 || res.status >= 500;
			throw new ApertusError(`apertus ${res.status}: ${(await res.text()).slice(0, 200)}`, res.status, retryable);
		}
		const data = (await res.json()) as CompletionResponse;
		const choice = data.choices?.[0];
		const text = (choice?.message?.content ?? choice?.text ?? "").trim();
		if (!text) throw new ApertusError("apertus returned an empty answer", res.status, true);
		const usage: Usage = {
			promptTokens: data.usage?.prompt_tokens ?? 0,
			completionTokens: data.usage?.completion_tokens ?? 0,
			reasoningTokens: data.usage?.completion_tokens_details?.reasoning_tokens ?? 0,
			cachedTokens: data.usage?.prompt_tokens_details?.cached_tokens ?? 0,
		};
		return { text, model: data.model ?? model, tokens: tokensOf(choice), usage };
	}

	/** Retry transient failures with backoff, and record every call, successful or not. */
	async function call(options: ChatOptions, send: () => Promise<Omit<ChatResult, "latencyMs">>): Promise<ChatResult> {
		const maxAttempts = options.attempts ?? 3;
		const started = Date.now();
		const record = { at: started, purpose: options.purpose };
		for (let attempt = 1; ; attempt++) {
			try {
				const result = await send();
				const latencyMs = Date.now() - started;
				onCall({
					...result.usage,
					...record,
					id: crypto.randomUUID(),
					model: result.model,
					latencyMs,
					attempts: attempt,
					ok: true,
					status: 200,
					error: null,
				});
				return { ...result, latencyMs };
			} catch (error) {
				const e = error instanceof ApertusError ? error : new ApertusError(String(error), null, false);
				if (!e.retryable || attempt >= maxAttempts) {
					onCall({
						...record,
						id: crypto.randomUUID(),
						model,
						latencyMs: Date.now() - started,
						attempts: attempt,
						ok: false,
						status: e.status,
						error: e.message.slice(0, 300),
						promptTokens: 0,
						completionTokens: 0,
						reasoningTokens: 0,
						cachedTokens: 0,
					});
					throw e;
				}
				await sleep(backoffMs(attempt));
			}
		}
	}

	return {
		model,
		chat(messages, options) {
			const body: Record<string, unknown> = { messages: foldSystem(messages) };
			if (messages.at(-1)?.role === "assistant") {
				// Continue a prefilled assistant answer instead of starting a new turn.
				body.continue_final_message = true;
				body.add_generation_prompt = false;
			}
			if (options.topLogprobs) {
				body.logprobs = true;
				body.top_logprobs = options.topLogprobs;
			}
			return call(options, () => request("/chat/completions", body, options));
		},
		complete(prompt, options) {
			const body: Record<string, unknown> = { prompt };
			if (options.topLogprobs) body.logprobs = options.topLogprobs;
			return call(options, () => request("/completions", body, options));
		},
	};
}

/** Remove quotes, labels and trailing notes the model likes to add. */
export function cleanLine(text: string): string {
	const line =
		text
			.split("\n")
			.map((l) => l.trim())
			.find((l) => l.length > 0) ?? "";
	return line
		.replace(/^(answer|réponse|antwort|risposta|message|text)\s*:\s*/i, "")
		.replace(/^["«“„'`]+|["»”“'`]+$/g, "")
		.trim();
}

/** Parse the first JSON object in a model answer. */
export function parseJsonObject<T>(text: string): T | null {
	const start = text.indexOf("{");
	const end = text.lastIndexOf("}");
	if (start === -1 || end <= start) return null;
	try {
		return JSON.parse(text.slice(start, end + 1)) as T;
	} catch {
		return null;
	}
}
