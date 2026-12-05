import { z } from "zod";
import { CANTON_CODES, type CantonCode, distanceKm, isCantonCode } from "../../shared/cantons";
import type { EvidenceDetails } from "../../shared/evidence";
import { GAMES } from "../../shared/games";
import type { WherefromAction, WherefromGuess, WherefromView } from "../../shared/games/wherefrom";
import { type RoundLevel, roundLevels } from "../../shared/levels";
import type { Locale } from "../../shared/locale";
import { majorityLocale } from "../../shared/locale";
import { cleanLine, parseJsonObject } from "../apertus";
import { SITUATIONS, type Situation } from "../content";
import { type GameContext, type GameServer, shuffle } from "../engine";
import { allDone, humanAnswers, languageName, placeOf, SECOND } from "./common";
import { situationsFor } from "./coverage";

/** What a player may send, checked before the game sees it. */
export const wherefromActions = z.discriminatedUnion("type", [
	z.object({ type: z.literal("write"), text: z.string().trim().min(1).max(160) }),
	z.object({ type: z.literal("guess"), canton: z.enum(CANTON_CODES as [CantonCode, ...CantonCode[]]) }),
]) satisfies z.ZodType<WherefromAction>;

const WRITE_MS = 60 * SECOND;
const GUESS_MS = 30 * SECOND;
const REVEAL_MS = 15 * SECOND;
/** Guesses this far off or more score nothing. */
const ZERO_KM = 150;

/** 100 for the right canton, down to 0 at ZERO_KM. */
export function guessPoints(km: number): number {
	return Math.max(0, Math.round(100 * (1 - km / ZERO_KM)));
}

function scored(truth: CantonCode, guess: CantonCode): WherefromGuess {
	const km = guess === truth ? 0 : distanceKm(truth, guess);
	return { canton: guess, km, points: guessPoints(km) };
}

interface Round {
	subject: string;
	canton: CantonCode;
	situation: Situation;
	answer: string | null;
	guesses: Record<string, CantonCode>;
	/** Undefined while Apertus thinks, null if it failed. */
	apertus: { canton: CantonCode; clues: string } | null | undefined;
	/** Guessing is over and only Apertus is awaited; whoever joins now cannot hold the reveal. */
	closed: boolean;
	points: Record<string, number>;
}

interface State {
	phase: WherefromView["phase"] | "done";
	index: number;
	/** Language Apertus explains its clues in. */
	locale: Locale;
	/** Who is guessed about in each round: players with a canton, in turn. */
	subjects: { id: string; canton: CantonCode }[];
	situations: Situation[];
	levels: RoundLevel[];
	round: Round;
}

type Ctx = GameContext<State>;

function startRound(state: State, ctx: Ctx): State {
	const subject = state.subjects[state.index] as State["subjects"][number];
	state.round = {
		subject: subject.id,
		canton: subject.canton,
		situation: state.situations[state.index] as Situation,
		answer: null,
		guesses: {},
		apertus: undefined,
		closed: false,
		points: {},
	};
	state.phase = "write";
	ctx.deadline(WRITE_MS);
	return state;
}

function guessers(state: State, ctx: Ctx): string[] {
	return ctx
		.players()
		.map((p) => p.id)
		.filter((id) => id !== state.round.subject);
}

function startGuess(state: State, ctx: Ctx): State {
	state.phase = "guess";
	ctx.deadline(GUESS_MS);
	askApertus(state, ctx);
	return state;
}

function askApertus(state: State, ctx: Ctx) {
	const { situation, answer } = state.round;
	ctx.spawn(
		() =>
			ctx.apertus.chat(
				[
					{
						role: "user",
						content: `Someone from Switzerland was asked: "${situation.prompt.en}". They typed, the way they really talk: "${answer}".
Which Swiss canton are they most likely from? Look at language, dialect words, spelling and local references.
Reply with JSON only: {"canton": "<two-letter canton code, one of ${CANTON_CODES.join(", ")}>", "clues": "<at most 15 words in ${languageName(state.locale)}: what gave it away>"}`,
					},
				],
				{ purpose: "wherefrom.guess", maxTokens: 120, temperature: 0.2 },
			),
		(s, result, c) => {
			const parsed = parseJsonObject<{ canton?: string; clues?: string }>(result.text);
			const code = parsed?.canton?.trim().toUpperCase();
			s.round.apertus = isCantonCode(code) ? { canton: code, clues: cleanLine(parsed?.clues ?? "").slice(0, 160) } : null;
			return maybeReveal(s, c);
		},
		(s, _error, c) => {
			s.round.apertus = null;
			return maybeReveal(s, c);
		},
	);
}

/** Reveal once everyone has guessed (or time is up) and Apertus has answered. */
function maybeReveal(state: State, ctx: Ctx, force = false): State {
	if (state.phase !== "guess") return state;
	const ids = guessers(state, ctx);
	const humansDone = force || state.round.closed || ids.length === 0 || allDone(ids, state.round.guesses, ctx);
	if (!humansDone) return state;
	if (state.round.apertus === undefined) {
		// Players are done; hold the reveal for Apertus without a visible timer.
		state.round.closed = true;
		ctx.deadline(null);
		return state;
	}
	return reveal(state, ctx);
}

function reveal(state: State, ctx: Ctx): State {
	const round = state.round;
	const results = Object.entries(round.guesses).map(([id, guess]) => [id, scored(round.canton, guess)] as const);
	for (const [id, r] of results) round.points[id] = r.points;
	const apertus = round.apertus ? scored(round.canton, round.apertus.canton) : null;
	if (apertus) {
		ctx.awardApertus(apertus.points);
		for (const [id, r] of results) if (r.points > apertus.points) ctx.versus(id, "caught");
		if (apertus.km > 0) ctx.versus(round.subject, "fooled");
	}
	// The subject scores for being recognisable: half the average guess. Rewards writing like home, not hiding it.
	const all = [...results.map(([, r]) => r.points), ...(apertus ? [apertus.points] : [])];
	if (all.length) round.points[round.subject] = Math.round(all.reduce((a, b) => a + b, 0) / all.length / 2);
	for (const [id, n] of Object.entries(round.points)) ctx.award(id, n);
	if (apertus) record(state, apertus, results, ctx);
	state.phase = "reveal";
	ctx.deadline(REVEAL_MS);
	return state;
}

function record(state: State, apertus: WherefromGuess, results: (readonly [string, WherefromGuess])[], ctx: Ctx) {
	const round = state.round;
	ctx.emit({
		round: state.index + 1,
		language: placeOf(round.canton).language,
		canton: round.canton,
		item: round.situation.id,
		level: state.levels[state.index] as RoundLevel,
		topic: "dialect",
		prompt: round.answer ?? "",
		modelOutput: `${apertus.canton}: ${round.apertus?.clues ?? ""}`,
		score: apertus.points / 100,
		outcome: apertus.km === 0 ? "right" : apertus.points > 0 ? "close" : "wrong",
		reason: null,
		detail: {
			situation: round.situation.id,
			guess: apertus.canton,
			km: Math.round(apertus.km),
			clues: round.apertus?.clues ?? null,
			humans: results.map(([, r]) => ({ canton: r.canton, km: Math.round(r.km) })),
		} satisfies EvidenceDetails["wherefrom"],
		contributions: [
			{ playerId: round.subject, role: "author", points: round.points[round.subject] ?? 0, correct: null },
			...results.map(([playerId, r]) => ({ playerId, role: "guesser" as const, points: r.points, correct: r.km === 0 })),
		],
		answers: humanAnswers({ [round.subject]: round.answer ?? "" }, () => results.length),
	});
}

/** The next round whose subject is here to write; rounds of players who left are skipped. */
function nextRound(state: State, ctx: Ctx): State {
	do state.index += 1;
	while (state.index < state.subjects.length && !ctx.player((state.subjects[state.index] as State["subjects"][number]).id)?.connected);
	if (state.index >= state.subjects.length) {
		state.phase = "done";
		ctx.deadline(null);
		return state;
	}
	return startRound(state, ctx);
}

export const wherefrom: GameServer<State, WherefromAction> = {
	id: "wherefrom",
	actions: wherefromActions,

	start(ctx) {
		const rounds = GAMES.wherefrom.rounds;
		const levels = roundLevels(ctx.level, rounds);
		const located = shuffle(
			ctx.players().flatMap((p) => (p.canton ? [{ id: p.id, canton: p.canton }] : [])),
			ctx.random,
		);
		const subjects = located.length
			? Array.from({ length: rounds }, (_, i) => located[i % located.length] as State["subjects"][number])
			: [];
		const state = {
			phase: "done",
			index: 0,
			locale: majorityLocale(ctx.players()),
			subjects,
			levels,
			situations: situationsFor(SITUATIONS, levels, ctx.random),
		} as State;
		return subjects.length ? startRound(state, ctx) : state;
	},

	act(state, playerId, action, ctx) {
		const round = state.round;
		if (action.type === "write" && state.phase === "write" && playerId === round.subject) {
			round.answer = action.text;
			return startGuess(state, ctx);
		}
		if (action.type === "guess" && state.phase === "guess" && playerId !== round.subject) {
			round.guesses[playerId] = action.canton;
			return maybeReveal(state, ctx);
		}
		return state;
	},

	timeout(state, ctx) {
		switch (state.phase) {
			case "write":
				// The subject did not answer in time: nothing to guess, move on.
				return nextRound(state, ctx);
			case "guess":
				return maybeReveal(state, ctx, true);
			case "reveal":
				return nextRound(state, ctx);
			default:
				return state;
		}
	},

	roster(state, ctx) {
		if (state.phase === "write" && !ctx.player(state.round.subject)?.connected) return nextRound(state, ctx);
		return maybeReveal(state, ctx);
	},

	round: (state) => Math.min(state.index + 1, state.subjects.length),
	phase: (state) => state.phase,
	finished: (state) => state.phase === "done",

	view(state, viewer): WherefromView | null {
		const round = state.round;
		switch (state.phase) {
			case "write":
				return { phase: "write", prompt: round.situation.prompt, subject: round.subject };
			case "guess":
				return {
					phase: "guess",
					prompt: round.situation.prompt,
					subject: round.subject,
					answer: round.answer ?? "",
					done: Object.keys(round.guesses),
					mine: viewer ? (round.guesses[viewer] ?? null) : null,
				};
			case "reveal":
				return {
					phase: "reveal",
					prompt: round.situation.prompt,
					subject: round.subject,
					answer: round.answer ?? "",
					canton: round.canton,
					guesses: Object.entries(round.guesses).map(([player, guess]) => ({ player, ...scored(round.canton, guess) })),
					apertus: round.apertus ? { ...scored(round.canton, round.apertus.canton), clues: round.apertus.clues } : null,
					points: round.points,
				};
			default:
				return null;
		}
	},
};
