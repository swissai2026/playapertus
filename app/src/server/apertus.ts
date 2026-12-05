/**
 * Client for Apertus through the Public AI OpenAI-compatible API.
 * Keeps the key on the server and handles the gateway quirks:
 * a User-Agent is required, and system messages are folded into the
 * first user message because the 70B sometimes rejects them.
 */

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
		message?: { content?: string | null };
		logprobs?: {
			content?: {
				token: string;
				logprob: number;
				top_logprobs?: { token: string; logprob: number }[];
			}[];
		} | null;
	}[];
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

export function createApertus(env: Env, onCall: (record: CallRecord) => void = () => {}): Apertus {
	const model = env.APERTUS_MODEL;

	async function request(messages: ChatMessage[], options: ChatOptions): Promise<Omit<ChatResult, "latencyMs">> {
		const body: Record<string, unknown> = {
			model,
			messages: foldSystem(messages),
			max_tokens: options.maxTokens ?? 200,
			temperature: options.temperature ?? 0.8,
		};
		if (options.stop) body.stop = options.stop;
		if (messages.at(-1)?.role === "assistant") {
			// Continue a prefilled assistant answer instead of starting a new turn.
			body.continue_final_message = true;
			body.add_generation_prompt = false;
		}
		if (options.topLogprobs) {
			body.logprobs = true;
			body.top_logprobs = options.topLogprobs;
		}
		let res: Response;
		try {
			res = await fetch(`${env.PUBLICAI_BASE_URL}/chat/completions`, {
				method: "POST",
				headers: {
					Authorization: `Bearer ${env.PUBLICAI_API_KEY}`,
					"User-Agent": env.PUBLICAI_USER_AGENT,
					"Content-Type": "application/json",
				},
				body: JSON.stringify(body),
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
		const text = choice?.message?.content?.trim() ?? "";
		if (!text) throw new ApertusError("apertus returned an empty answer", res.status, true);
		const tokens = (choice?.logprobs?.content ?? []).map((t) => ({
			token: t.token,
			probability: Math.exp(t.logprob),
			top: (t.top_logprobs ?? []).map((a) => ({ token: a.token, probability: Math.exp(a.logprob) })),
		}));
		const usage: Usage = {
			promptTokens: data.usage?.prompt_tokens ?? 0,
			completionTokens: data.usage?.completion_tokens ?? 0,
			reasoningTokens: data.usage?.completion_tokens_details?.reasoning_tokens ?? 0,
			cachedTokens: data.usage?.prompt_tokens_details?.cached_tokens ?? 0,
		};
		return { text, model: data.model ?? model, tokens, usage };
	}

	return {
		model,
		async chat(messages, options) {
			const maxAttempts = options.attempts ?? 3;
			const started = Date.now();
			let attempt = 0;
			for (;;) {
				attempt += 1;
				try {
					const result = await request(messages, options);
					const latencyMs = Date.now() - started;
					onCall({
						...result.usage,
						id: crypto.randomUUID(),
						at: started,
						model: result.model,
						purpose: options.purpose,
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
							id: crypto.randomUUID(),
							at: started,
							model,
							purpose: options.purpose,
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
