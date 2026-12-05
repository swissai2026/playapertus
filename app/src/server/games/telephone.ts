import { z } from "zod";
import type { EvidenceDetails } from "../../shared/evidence";
import { GAMES } from "../../shared/games";
import { SAYING, type TelephoneAction, type TelephoneView } from "../../shared/games/telephone";
import { gameLevel } from "../../shared/levels";
import type { Locale } from "../../shared/locale";
import { majorityLocale } from "../../shared/locale";
import { cleanLine } from "../apertus";
import { PROVERBS } from "../content";
import { type GameContext, type GameServer, mulberry32, sample, shuffle } from "../engine";
import {
	admitWriters,
	allDone,
	humanAnswers,
	LANGUAGE_NAMES,
	labelOptions,
	languageName,
	pickWriters,
	SECOND,
	sameText,
	votersOf,
} from "./common";

/** What a player may send, checked before the game sees it. */
export const telephoneActions = z.discriminatedUnion("type", [
	z.object({ type: z.literal("write"), text: z.string().trim().min(3).max(140) }),
	z.object({ type: z.literal("match"), option: z.string() }),
]) satisfies z.ZodType<TelephoneAction>;

const WRITE_MS = 75 * SECOND;
const MATCH_MS = 35 * SECOND;
const REVEAL_MS = 16 * SECOND;
/** A player who recognises where a result came from. */
const MATCH_POINTS = 100;
/** Apertus, per player who recognised the sentence: its translations kept the meaning. */
const KEPT_POINTS = 50;
const NATIONAL = ["de", "fr", "it", "rm"];

/** Where a sentence went: its language, the languages it passed through, and the text at each stop. */
interface Trip {
	language: string;
	route: string[];
	chain: string[];
}

interface Original {
	author: string;
	text: string;
	/** Seed id, for a Swiss saying. */
	proverb: string | null;
	/** Known up front for a saying; detected by Apertus for what players write. */
	language: string | null;
	/** Picks the stops, once the language is known. */
	seed: number;
	/** Undefined while travelling, null if the trip failed. */
	trip: Trip | null | undefined;
}

interface State {
	phase: TelephoneView["phase"] | "done";
	locale: Locale;
	writers: string[];
	written: Record<string, string>;
	originals: Original[];
	/** Option key -> index in originals, shared by every round. */
	keys: Record<string, number>;
	order: string[];
	/** Originals to match, one per round. */
	rounds: number[];
	index: number;
	votes: Record<string, string>;
	points: Record<string, number>;
}

type Ctx = GameContext<State>;

/** Other languages a sentence passes through: one on easy, two on medium, three on hard. */
const STOPS = { easy: 1, medium: 2, hard: 3 };

/** From the original language through other national languages, ending where the table can read it. */
function routeFrom(start: string, end: Locale, stops: number, random: () => number): string[] {
	const through = shuffle(
		NATIONAL.filter((l) => l !== start && l !== end),
		random,
	).slice(0, stops);
	return [start, ...through, end];
}

function travel(state: State, ctx: Ctx) {
	const seed = () => Math.floor(ctx.random() * 2 ** 31);
	const humans: Original[] = Object.entries(state.written).map(([author, text]) => ({
		author,
		text,
		proverb: null,
		language: null,
		seed: seed(),
		trip: undefined,
	}));
	// A Swiss saying always travels too: every game gets one, and two players still have choices.
	const proverb = sample(PROVERBS, ctx.random);
	const saying: Original = {
		author: SAYING,
		text: proverb.text,
		proverb: proverb.id,
		language: proverb.language,
		seed: seed(),
		trip: undefined,
	};
	// The same sentence twice would be two options nobody can tell apart: it travels once.
	const seen = new Set<string>();
	const distinct = [saying, ...humans].filter((o) => {
		const key = sameText(o.text);
		if (seen.has(key)) return false;
		seen.add(key);
		return true;
	});
	state.originals = shuffle(distinct, ctx.random);
	state.phase = "travel";
	ctx.deadline(null);
	state.originals.forEach((original, i) => {
		ctx.spawn(
			() => translateAlong(ctx, original, state.locale),
			(s, trip, c) => {
				(s.originals[i] as Original).trip = trip;
				return maybeMatch(s, c);
			},
			(s, _error, c) => {
				(s.originals[i] as Original).trip = null;
				return maybeMatch(s, c);
			},
		);
	});
}

/** What players actually wrote in, dialect included: the route and the evidence start there. */
async function detectLanguage(ctx: Ctx, text: string): Promise<string> {
	const codes = Object.keys(LANGUAGE_NAMES);
	const result = await ctx.apertus.chat(
		[
			{
				role: "user",
				content: `Which language is this text written in? Reply with one code only: ${codes.map((c) => `${c} (${languageName(c)})`).join(", ")}, or "other".\n\n${text}`,
			},
		],
		{ purpose: "telephone.detect", maxTokens: 4, temperature: 0 },
	);
	const code =
		result.text
			.trim()
			.toLowerCase()
			.match(/[a-z]+/)?.[0] ?? "";
	return codes.includes(code) ? code : "other";
}

/** One translation per hop, each from the previous result: a game of telephone. */
async function translateAlong(ctx: Ctx, original: Original, end: Locale): Promise<Trip> {
	const language = original.language ?? (await detectLanguage(ctx, original.text));
	const route = routeFrom(language, end, STOPS[gameLevel(ctx.level)], mulberry32(original.seed));
	const chain = [original.text];
	for (const language of route.slice(1)) {
		const result = await ctx.apertus.chat(
			[
				{
					role: "user",
					content: `Translate this text into ${languageName(language)}. Keep its meaning. Reply with only the translation.\n\n${chain.at(-1)}`,
				},
			],
			{ purpose: "telephone.translate", maxTokens: 160, temperature: 0.3 },
		);
		chain.push(cleanLine(result.text).slice(0, 280) || "…");
	}
	return { language, route, chain };
}

/** Start matching once every trip has ended. */
function maybeMatch(state: State, ctx: Ctx): State {
	if (state.phase !== "travel" || state.originals.some((o) => o.trip === undefined)) return state;
	const arrived = state.originals.map((o, i) => [o, i] as const).filter(([o]) => o.trip);
	if (arrived.length < 2) {
		state.phase = "done";
		return state;
	}
	const labelled = labelOptions(
		arrived.map(([, i]) => String(i)),
		ctx.random,
	);
	state.order = labelled.order;
	state.keys = Object.fromEntries(Object.entries(labelled.keys).map(([k, i]) => [k, Number(i)]));
	state.rounds = shuffle(
		arrived.map(([, i]) => i),
		ctx.random,
	).slice(0, GAMES.telephone.rounds);
	state.index = 0;
	return startMatch(state, ctx);
}

function current(state: State): Original & { trip: Trip } {
	return state.originals[state.rounds[state.index] as number] as Original & { trip: Trip };
}

function answerKey(state: State): string {
	return state.order.find((k) => state.keys[k] === state.rounds[state.index]) as string;
}

function startMatch(state: State, ctx: Ctx): State {
	state.votes = {};
	state.points = {};
	if (matchers(state, ctx).length === 0) return next(state, ctx);
	state.phase = "match";
	ctx.deadline(MATCH_MS);
	return state;
}

function matchers(state: State, ctx: Ctx): string[] {
	return ctx
		.players()
		.map((p) => p.id)
		.filter((id) => id !== current(state).author);
}

function maybeReveal(state: State, ctx: Ctx, force = false): State {
	if (state.phase !== "match") return state;
	if (!force && !allDone(matchers(state, ctx), state.votes, ctx)) return state;
	const answer = answerKey(state);
	const right = Object.entries(state.votes)
		.filter(([, k]) => k === answer)
		.map(([id]) => id);
	for (const id of right) state.points[id] = MATCH_POINTS;
	for (const [id, n] of Object.entries(state.points)) ctx.award(id, n);
	ctx.awardApertus(right.length * KEPT_POINTS);
	const author = current(state).author;
	if (author !== SAYING && Object.keys(state.votes).length > 0 && !survived(state)) ctx.versus(author, "fooled");
	record(state, right, ctx);
	state.phase = "reveal";
	ctx.deadline(REVEAL_MS);
	return state;
}

function survived(state: State): boolean {
	const votes = Object.values(state.votes);
	return votes.filter((k) => k === answerKey(state)).length * 2 >= Math.max(1, votes.length);
}

function record(state: State, right: string[], ctx: Ctx) {
	const original = current(state);
	const { language, route, chain } = original.trip;
	const voters = Object.keys(state.votes);
	if (voters.length === 0) return;
	ctx.emit({
		round: state.index + 1,
		language,
		canton: null,
		item: original.proverb,
		level: gameLevel(ctx.level),
		topic: "translation",
		prompt: original.text,
		modelOutput: chain.at(-1) ?? "",
		score: right.length / voters.length,
		outcome: survived(state) ? "survived" : "lost",
		reason: survived(state) ? "none" : "meaning",
		detail: { route, chain, proverb: original.proverb, options: state.order.length } satisfies EvidenceDetails["telephone"],
		contributions: [
			...(original.author === SAYING ? [] : [{ playerId: original.author, role: "author" as const, points: 0, correct: null }]),
			...voters.map((playerId) => ({
				playerId,
				role: "voter" as const,
				points: state.points[playerId] ?? 0,
				correct: right.includes(playerId),
			})),
		],
		answers: original.author === SAYING ? [] : humanAnswers({ [original.author]: original.text }, () => right.length),
	});
}

function next(state: State, ctx: Ctx): State {
	state.index += 1;
	if (state.index >= state.rounds.length) {
		state.phase = "done";
		ctx.deadline(null);
		return state;
	}
	return startMatch(state, ctx);
}

export const telephone: GameServer<State, TelephoneAction> = {
	id: "telephone",
	actions: telephoneActions,

	start(ctx) {
		ctx.deadline(WRITE_MS);
		return {
			phase: "write",
			locale: majorityLocale(ctx.players()),
			writers: pickWriters(ctx.players(), 0),
			written: {},
			originals: [],
			keys: {},
			order: [],
			rounds: [],
			index: 0,
			votes: {},
			points: {},
		};
	},

	act(state, playerId, action, ctx) {
		if (action.type === "write" && state.phase === "write" && state.writers.includes(playerId)) {
			state.written[playerId] = action.text;
			if (allDone(state.writers, state.written, ctx)) travel(state, ctx);
			return state;
		}
		if (
			action.type === "match" &&
			state.phase === "match" &&
			playerId !== current(state).author &&
			Object.hasOwn(state.keys, action.option)
		) {
			state.votes[playerId] = action.option;
			return maybeReveal(state, ctx);
		}
		return state;
	},

	timeout(state, ctx) {
		switch (state.phase) {
			case "write":
				travel(state, ctx);
				return state;
			case "match":
				return maybeReveal(state, ctx, true);
			case "reveal":
				return next(state, ctx);
			default:
				return state;
		}
	},

	roster(state, ctx) {
		if (state.phase === "write") {
			admitWriters(state.writers, ctx);
			if (allDone(state.writers, state.written, ctx)) travel(state, ctx);
		}
		if (state.phase === "match" && matchers(state, ctx).length === 0) {
			return Object.keys(state.votes).length === 0 ? next(state, ctx) : maybeReveal(state, ctx, true);
		}
		return maybeReveal(state, ctx);
	},

	round: (state) => (state.phase === "match" || state.phase === "reveal" ? state.index + 1 : 1),
	rounds: (state) => state.rounds.length || GAMES.telephone.rounds,
	phase: (state) => state.phase,
	finished: (state) => state.phase === "done",

	view(state, viewer): TelephoneView | null {
		switch (state.phase) {
			case "write":
				return {
					phase: "write",
					writers: state.writers,
					done: Object.keys(state.written),
					mine: viewer ? (state.written[viewer] ?? null) : null,
				};
			case "travel":
				return { phase: "travel", total: state.originals.length, arrived: state.originals.filter((o) => o.trip !== undefined).length };
			case "match":
			case "reveal": {
				const { author, trip } = current(state);
				const { route, chain } = trip;
				const options = state.order.map((key) => ({ key, text: (state.originals[state.keys[key] as number] as Original).text }));
				const own = viewer ? (state.order.find((k) => state.originals[state.keys[k] as number]?.author === viewer) ?? null) : null;
				const result = chain.at(-1) ?? "";
				if (state.phase === "match") {
					return {
						phase: "match",
						result,
						route,
						author,
						options,
						// Your own sentence is never the answer while you vote: authors sit their round out.
						own,
						mine: viewer ? (state.votes[viewer] ?? null) : null,
						done: Object.keys(state.votes),
					};
				}
				return {
					phase: "reveal",
					result,
					route,
					chain,
					author,
					answer: answerKey(state),
					options: options.map((o) => ({ ...o, voters: votersOf(state.votes, o.key) })),
					survived: survived(state),
					points: state.points,
				};
			}
			default:
				return null;
		}
	},
};
