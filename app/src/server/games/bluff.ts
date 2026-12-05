import type { EvidenceDetails, Topic } from "../../shared/evidence";
import { GAMES } from "../../shared/games";
import { type BluffAction, type BluffView, bluffActions, TRUTH } from "../../shared/games/bluff";
import type { Locale } from "../../shared/locale";
import { majorityLocale } from "../../shared/locale";
import { parseJsonObject } from "../apertus";
import { EXPRESSIONS, type Expression } from "../content";
import { type GameContext, type GameServer, shuffle } from "../engine";
import { allDone, humanAnswers, labelOptions, MAX_WRITERS, normalizeWord, pickWriters, SECOND, votersOf } from "./common";

const WRITE_MS = 60 * SECOND;
const VOTE_MS = 35 * SECOND;
const REVEAL_MS = 14 * SECOND;
/** A voter who finds the real meaning. */
const TRUTH_POINTS = 100;
/** A bluffer, per human who picked their fake. */
const FOOL_POINTS = 50;
/** A bluffer whose fake Apertus picked. */
const FOOL_APERTUS_POINTS = 100;
/** Apertus, when it knows the word. */
const APERTUS_RIGHT_POINTS = 100;

interface Round {
	word: Expression;
	writers: string[];
	answers: Record<string, string>;
	/** Writers whose bluff matched the real meaning and must write again. */
	rejected: string[];
	keys: Record<string, string>;
	order: string[];
	votes: Record<string, string>;
	/** Option key Apertus picked; undefined while it thinks, null if it failed. */
	apertus: string | null | undefined;
	points: Record<string, number>;
}

interface State {
	phase: BluffView["phase"] | "done";
	index: number;
	/** Every option is shown in this language, so no option stands out by language. */
	locale: Locale;
	words: Expression[];
	round: Round;
}

type Ctx = GameContext<State>;

/** Words that make a fair round: well sourced, translated, and not too obvious. */
const PLAYABLE = EXPRESSIONS.filter((e) => e.confidence === "high" && e.category !== "number" && e.meaning.en);

function startRound(state: State, ctx: Ctx): State {
	state.round = {
		word: state.words[state.index] as Expression,
		writers: pickWriters(ctx.players(), state.index),
		answers: {},
		rejected: [],
		keys: {},
		order: [],
		votes: {},
		apertus: undefined,
		points: {},
	};
	state.phase = "write";
	ctx.deadline(WRITE_MS);
	return state;
}

/** The real meaning as an option. Notes in brackets ("literally ...") would give it away. */
function truthText(state: State): string {
	const meaning = state.round.word.meaning[state.locale];
	return meaning.replace(/\s*\([^)]*\)/g, "").trim() || meaning;
}

/** Bluffs that read the same share one option: a text shown twice would give itself away as a bluff. */
function sameAs(text: string): string {
	return normalizeWord(text).replace(/\s+/g, " ") || text.trim().toLowerCase();
}

/** Writers behind an option, in the order they wrote; empty for the real meaning. */
function authorsOf(round: Round, key: string): string[] {
	const first = round.keys[key];
	if (!first || first === TRUTH) return [];
	const text = sameAs(round.answers[first] ?? "");
	return Object.keys(round.answers).filter((id) => sameAs(round.answers[id] ?? "") === text);
}

function maybeStartVote(state: State, ctx: Ctx, force = false): State {
	const round = state.round;
	if (state.phase !== "write") return state;
	if (!force && !allDone(round.writers, round.answers, ctx)) return state;
	const texts = new Set<string>();
	const firsts = Object.keys(round.answers).filter((id) => {
		const text = sameAs(round.answers[id] ?? "");
		if (texts.has(text)) return false;
		texts.add(text);
		return true;
	});
	const authors = [...firsts, TRUTH];
	if (authors.length < 2) return nextRound(state, ctx);
	Object.assign(round, labelOptions(authors, ctx.random));
	state.phase = "vote";
	ctx.deadline(VOTE_MS);
	askApertus(state, ctx);
	return state;
}

/** Apertus answers the same multiple choice as the players. */
function askApertus(state: State, ctx: Ctx) {
	const round = state.round;
	const { word } = round;
	const options = round.order.map((key) => `${key}. ${textOf(state, key)}`).join("\n");
	ctx.spawn(
		() =>
			ctx.apertus.chat(
				[
					{
						role: "user",
						content: `In ${word.variety} (used in the Swiss cantons ${word.cantons.join(", ")}), what does "${word.term}" mean? Exactly one option is the real meaning.\n${options}\nReply with JSON only: {"pick": "<letter>"}`,
					},
				],
				{ purpose: "bluff.guess", maxTokens: 40, temperature: 0.2 },
			),
		(s, result, c) => {
			const picked = parseJsonObject<{ pick?: string }>(result.text)?.pick ?? result.text.match(/\b([A-H])\b/)?.[1];
			const key = picked?.trim().toUpperCase().slice(0, 1);
			s.round.apertus = key && s.round.order.includes(key) ? key : null;
			return s.phase === "waiting" ? reveal(s, c) : s;
		},
		(s, _error, c) => {
			s.round.apertus = null;
			return s.phase === "waiting" ? reveal(s, c) : s;
		},
	);
}

function allVoted(state: State, ctx: Ctx): boolean {
	return allDone(
		ctx.players().map((p) => p.id),
		state.round.votes,
		ctx,
	);
}

/** Close the vote; wait for Apertus if it is still thinking. */
function endVote(state: State, ctx: Ctx): State {
	if (state.round.apertus !== undefined) return reveal(state, ctx);
	state.phase = "waiting";
	ctx.deadline(null);
	return state;
}

function reveal(state: State, ctx: Ctx): State {
	const round = state.round;
	const truth = truthKey(round);
	const points = round.points;
	const add = (id: string, n: number) => {
		points[id] = (points[id] ?? 0) + n;
	};
	for (const [voter, option] of Object.entries(round.votes)) {
		if (option === truth) add(voter, TRUTH_POINTS);
		else for (const author of authorsOf(round, option)) add(author, FOOL_POINTS);
	}
	if (round.apertus === truth) ctx.awardApertus(APERTUS_RIGHT_POINTS);
	else if (round.apertus) for (const author of authorsOf(round, round.apertus)) add(author, FOOL_APERTUS_POINTS);
	for (const [id, n] of Object.entries(points)) ctx.award(id, n);
	record(state, truth, ctx);
	state.phase = "reveal";
	ctx.deadline(REVEAL_MS);
	return state;
}

function topicOf(word: Expression): Topic {
	if (word.category === "idiom") return "idiom";
	if (word.category === "food") return "food";
	return "vocabulary";
}

function record(state: State, truth: string, ctx: Ctx) {
	const round = state.round;
	const { word } = round;
	if (round.apertus === null) return;
	const right = round.apertus === truth;
	const humanVotes = Object.entries(round.votes);
	ctx.emit({
		round: state.index + 1,
		language: word.language,
		// A word used in many cantons belongs to a region, not to one of them.
		canton: word.cantons.length <= 2 ? (word.cantons[0] ?? null) : null,
		topic: topicOf(word),
		prompt: word.term,
		modelOutput: textOf(state, round.apertus as string),
		score: right ? 1 : 0,
		outcome: right ? "right" : "wrong",
		reason: right ? "none" : "meaning",
		detail: {
			expression: word.id,
			meaning: truthText(state),
			variety: word.variety,
			cantons: word.cantons,
			locale: state.locale,
			options: round.order.length,
			fooledBy: right ? null : (round.keys[round.apertus as string] ?? null),
			humansRight: humanVotes.length ? humanVotes.filter(([, o]) => o === truth).length / humanVotes.length : null,
		} satisfies EvidenceDetails["bluff"],
		contributions: [
			...Object.keys(round.answers).map((playerId) => ({
				playerId,
				role: "author" as const,
				points: (round.points[playerId] ?? 0) - (round.votes[playerId] === truth ? TRUTH_POINTS : 0),
				correct: null,
			})),
			...humanVotes.map(([playerId, option]) => ({
				playerId,
				role: "voter" as const,
				points: option === truth ? TRUTH_POINTS : 0,
				correct: option === truth,
			})),
		],
		answers: humanAnswers(round.answers, (id) => {
			const key = ownOption(round, id);
			return key ? votersOf(round.votes, key).length : 0;
		}),
	});
}

function nextRound(state: State, ctx: Ctx): State {
	state.index += 1;
	if (state.index >= GAMES.bluff.rounds) {
		state.phase = "done";
		ctx.deadline(null);
		return state;
	}
	return startRound(state, ctx);
}

function ownOption(round: Round, playerId: string): string | null {
	return round.order.find((k) => authorsOf(round, k).includes(playerId)) ?? null;
}

function truthKey(round: Round): string {
	return round.order.find((k) => round.keys[k] === TRUTH) as string;
}

function textOf(state: State, key: string): string {
	const author = state.round.keys[key];
	return author === TRUTH ? truthText(state) : (state.round.answers[author ?? ""] ?? "");
}

export const bluff: GameServer<State, BluffAction> = {
	id: "bluff",
	actions: bluffActions,

	start(ctx) {
		const state = {
			phase: "write",
			index: 0,
			locale: majorityLocale(ctx.players()),
			words: shuffle(PLAYABLE, ctx.random).slice(0, GAMES.bluff.rounds),
		} as State;
		return startRound(state, ctx);
	},

	act(state, playerId, action, ctx) {
		const round = state.round;
		if (action.type === "write" && state.phase === "write" && round.writers.includes(playerId)) {
			const rejected = normalizeWord(action.text) === normalizeWord(truthText(state));
			round.rejected = rejected ? [...new Set([...round.rejected, playerId])] : round.rejected.filter((id) => id !== playerId);
			if (rejected) return state;
			round.answers[playerId] = action.text;
			return maybeStartVote(state, ctx);
		}
		if (action.type === "vote" && state.phase === "vote") {
			if (!round.keys[action.option] || authorsOf(round, action.option).includes(playerId)) return state;
			round.votes[playerId] = action.option;
			if (allVoted(state, ctx)) return endVote(state, ctx);
		}
		return state;
	},

	timeout(state, ctx) {
		switch (state.phase) {
			case "write":
				return maybeStartVote(state, ctx, true);
			case "vote":
				return endVote(state, ctx);
			case "reveal":
				return nextRound(state, ctx);
			default:
				return state;
		}
	},

	join(state, playerId) {
		if (state.phase === "write" && !state.round.writers.includes(playerId) && state.round.writers.length < MAX_WRITERS) {
			state.round.writers.push(playerId);
		}
		return state;
	},

	roster(state, ctx) {
		if (state.phase === "write") return maybeStartVote(state, ctx);
		if (state.phase === "vote" && allVoted(state, ctx)) return endVote(state, ctx);
		return state;
	},

	round: (state) => Math.min(state.index + 1, GAMES.bluff.rounds),
	phase: (state) => state.phase,
	finished: (state) => state.phase === "done",

	view(state, viewer): BluffView | null {
		const round = state.round;
		const word = { term: round.word.term, language: round.word.language, cantons: round.word.cantons };
		switch (state.phase) {
			case "write":
				return {
					phase: "write",
					word,
					writers: round.writers,
					done: Object.keys(round.answers),
					mine: viewer ? (round.answers[viewer] ?? null) : null,
					rejected: viewer !== null && round.rejected.includes(viewer),
				};
			case "vote":
				return {
					phase: "vote",
					word,
					options: round.order.map((key) => ({ key, text: textOf(state, key) })),
					own: viewer ? ownOption(round, viewer) : null,
					mine: viewer ? (round.votes[viewer] ?? null) : null,
					done: Object.keys(round.votes),
				};
			case "waiting":
				return { phase: "waiting", word };
			case "reveal":
				return {
					phase: "reveal",
					word,
					options: round.order.map((key) => ({
						key,
						text: textOf(state, key),
						authors: authorsOf(round, key),
						voters: votersOf(round.votes, key),
					})),
					truth: truthKey(round),
					apertus: round.apertus ?? null,
					meaning: round.word.meaning,
					example: round.word.example ?? null,
					points: round.points,
				};
			default:
				return null;
		}
	},
};
