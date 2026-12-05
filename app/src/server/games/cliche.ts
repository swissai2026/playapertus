import { z } from "zod";
import type { EvidenceDetails, Topic } from "../../shared/evidence";
import { GAMES } from "../../shared/games";
import type { ClicheAction, ClicheView } from "../../shared/games/cliche";
import { type RoundLevel, roundLevels } from "../../shared/levels";
import type { Locale } from "../../shared/locale";
import { majorityLocale } from "../../shared/locale";
import type { Apertus } from "../apertus";
import { CLICHES, type Cliche } from "../content";
import type { GameContext, GameServer } from "../engine";
import { allDone, humanAnswers, SECOND } from "./common";
import { clichesFor } from "./coverage";
import { type Candidate, candidates, groupAnswers, sameWord } from "./words";

/** What a player may send, checked before the game sees it. */
export const clicheActions = z.object({
	type: z.literal("write"),
	text: z.string().trim().min(1).max(40),
}) satisfies z.ZodType<ClicheAction>;

const WRITE_MS = 40 * SECOND;
const REVEAL_MS = 16 * SECOND;
/** A player, per other player who said the same thing. */
const MATCH_POINTS = 50;
/** Apertus, per player whose answer is among its top guesses. */
const APERTUS_POINTS = 50;
/** How deep in Apertus's list a player's answer still counts as predicted. */
const APERTUS_TOP = 3;

interface Round {
	cliche: Cliche;
	answers: Record<string, string>;
	/** Undefined while Apertus thinks, null if it failed. */
	apertus: Candidate[] | null | undefined;
	points: Record<string, number>;
}

interface State {
	phase: ClicheView["phase"] | "done";
	index: number;
	locale: Locale;
	cliches: Cliche[];
	levels: RoundLevel[];
	round: Round;
}

type Ctx = GameContext<State>;

function sentence(state: State): string {
	return state.round.cliche.prompt[state.locale];
}

function startRound(state: State, ctx: Ctx): State {
	state.round = { cliche: state.cliches[state.index] as Cliche, answers: {}, apertus: undefined, points: {} };
	state.phase = "write";
	ctx.deadline(WRITE_MS);
	askApertus(state, ctx);
	return state;
}

/**
 * The whole sentence, blank included, framed so that Apertus's next words are
 * its answer: both sides of the blank shape the guess, and the answer's
 * token probabilities are still the model's own.
 */
const FILL: Record<Locale, (sentence: string) => string> = {
	en: (s) => `Fill in the blank with one word.\nSentence: ${s}\nMissing word: "`,
	fr: (s) => `Complète le trou avec un seul mot.\nPhrase : ${s}\nMot manquant : "`,
	de: (s) => `Ergänze die Lücke mit einem Wort.\nSatz: ${s}\nFehlendes Wort: "`,
	it: (s) => `Completa lo spazio con una sola parola.\nFrase: ${s}\nParola mancante: "`,
};

export const fillPrompt = (sentence: string, locale: Locale) => FILL[locale](sentence);

/** Most first-word alternatives worth completing into whole words. */
const BRANCHES = 10;
/** A token that starts with one of these ends the word before it. */
const WORD_END = /^[\s.,!?;:()"'“”„«»…-]/;

/**
 * Apertus's ranked words for the blank, with true probabilities. The next
 * token's alternatives are often fragments ("Pap" for "Papet"), so each one
 * is continued greedily until its word ends; the word's probability is the
 * product of its tokens.
 */
export async function expectedWords(apertus: Apertus, prompt: string): Promise<Candidate[]> {
	const first = await apertus.complete(prompt, { purpose: "cliche.rank", maxTokens: 1, temperature: 0, topLogprobs: 20 });
	const branches = (first.tokens[0]?.top ?? [])
		.filter((alt) => alt.token.trim() && !WORD_END.test(alt.token.trimStart()))
		.slice(0, BRANCHES);
	const words = await Promise.all(
		branches.map(async (alt) => {
			const rest = await apertus
				.complete(prompt + alt.token, { purpose: "cliche.word", maxTokens: 6, temperature: 0, topLogprobs: 1 })
				.catch(() => null);
			// Without its ending, a fragment ("p") is not a word anyone could have said.
			if (!rest) return null;
			let word = alt.token.trim();
			let probability = alt.probability;
			for (const t of rest.tokens) {
				if (WORD_END.test(t.token)) break;
				word += t.token;
				probability *= t.probability;
			}
			return { token: word, probability };
		}),
	);
	return candidates(words.filter((w) => w !== null));
}

function askApertus(state: State, ctx: Ctx) {
	const prompt = fillPrompt(sentence(state), state.locale);
	ctx.spawn(
		() => expectedWords(ctx.apertus, prompt),
		(s, list, c) => {
			s.round.apertus = list.length ? list : null;
			return maybeReveal(s, c);
		},
		(s, _error, c) => {
			s.round.apertus = null;
			return maybeReveal(s, c);
		},
	);
}

function maybeReveal(state: State, ctx: Ctx, force = false): State {
	if (state.phase !== "write" && state.phase !== "waiting") return state;
	const ids = ctx.players().map((p) => p.id);
	if (!force && state.phase !== "waiting" && !allDone(ids, state.round.answers, ctx)) return state;
	if (state.round.apertus === undefined) {
		state.phase = "waiting";
		ctx.deadline(null);
		return state;
	}
	return reveal(state, ctx);
}

function reveal(state: State, ctx: Ctx): State {
	const round = state.round;
	const groups = groupAnswers(round.answers);
	for (const g of groups) for (const id of g.players) round.points[id] = (g.players.length - 1) * MATCH_POINTS;
	const top = (round.apertus ?? []).slice(0, APERTUS_TOP);
	const predicted = Object.values(round.answers).filter((a) => top.some((c) => sameWord(c.word, a))).length;
	ctx.awardApertus(predicted * APERTUS_POINTS);
	for (const [id, answer] of Object.entries(round.answers)) if (!top.some((c) => sameWord(c.word, answer))) ctx.versus(id, "fooled");
	for (const [id, n] of Object.entries(round.points)) if (n) ctx.award(id, n);
	if (round.apertus && Object.keys(round.answers).length) record(state, round.apertus, predicted, ctx);
	state.phase = "reveal";
	ctx.deadline(REVEAL_MS);
	return state;
}

function topicOf(cliche: Cliche): Topic {
	if (cliche.topic === "food") return "food";
	if (cliche.topic === "places") return "places";
	return "stereotypes";
}

function record(state: State, apertus: Candidate[], predicted: number, ctx: Ctx) {
	const round = state.round;
	const total = Object.keys(round.answers).length;
	const top = apertus.slice(0, APERTUS_TOP);
	ctx.emit({
		round: state.index + 1,
		language: state.locale,
		canton: round.cliche.canton,
		item: round.cliche.id,
		level: state.levels[state.index] as RoundLevel,
		topic: topicOf(round.cliche),
		prompt: sentence(state),
		modelOutput: apertus[0]?.word ?? "",
		score: predicted / total,
		outcome: predicted * 2 >= total ? "aligned" : "off",
		reason: null,
		detail: {
			cliche: round.cliche.id,
			apertus: apertus.map((c) => ({ word: c.word, p: Math.round(c.probability * 1000) / 1000 })),
			groups: groupAnswers(round.answers).map((g) => ({
				text: g.text,
				n: g.players.length,
				predicted: top.some((c) => sameWord(c.word, g.text)),
			})),
		} satisfies EvidenceDetails["cliche"],
		contributions: Object.keys(round.answers).map((playerId) => ({
			playerId,
			role: "author" as const,
			points: round.points[playerId] ?? 0,
			correct: top.some((c) => sameWord(c.word, round.answers[playerId] ?? "")),
		})),
		answers: humanAnswers(round.answers, (id) => groupAnswers(round.answers).find((g) => g.players.includes(id))?.players.length ?? 1),
	});
}

function nextRound(state: State, ctx: Ctx): State {
	state.index += 1;
	if (state.index >= state.cliches.length) {
		state.phase = "done";
		ctx.deadline(null);
		return state;
	}
	return startRound(state, ctx);
}

export const cliche: GameServer<State, ClicheAction> = {
	id: "cliche",
	actions: clicheActions,

	start(ctx) {
		const players = ctx.players();
		const levels = roundLevels(ctx.level, GAMES.cliche.rounds);
		const state = {
			phase: "write",
			index: 0,
			locale: majorityLocale(players),
			levels,
			cliches: clichesFor(CLICHES, players, levels, ctx.random),
		} as State;
		return startRound(state, ctx);
	},

	act(state, playerId, action, ctx) {
		if (state.phase !== "write") return state;
		state.round.answers[playerId] = action.text;
		return maybeReveal(state, ctx);
	},

	timeout(state, ctx) {
		if (state.phase === "write") return maybeReveal(state, ctx, true);
		if (state.phase === "reveal") return nextRound(state, ctx);
		return state;
	},

	roster: (state, ctx) => maybeReveal(state, ctx),

	round: (state) => Math.min(state.index + 1, GAMES.cliche.rounds),
	phase: (state) => state.phase,
	finished: (state) => state.phase === "done",

	view(state, viewer): ClicheView | null {
		const round = state.round;
		const base = { sentence: sentence(state), lang: state.locale, canton: round.cliche.canton };
		switch (state.phase) {
			case "write":
				return {
					phase: "write",
					...base,
					done: Object.keys(round.answers),
					mine: viewer ? (round.answers[viewer] ?? null) : null,
				};
			case "waiting":
				return { phase: "waiting", ...base };
			case "reveal":
				return {
					phase: "reveal",
					...base,
					apertus: (round.apertus ?? []).map((c) => ({
						...c,
						players: Object.entries(round.answers)
							.filter(([, a]) => sameWord(c.word, a))
							.map(([id]) => id),
					})),
					groups: groupAnswers(round.answers),
					points: round.points,
				};
			default:
				return null;
		}
	},
};
