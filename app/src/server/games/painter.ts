import { z } from "zod";
import type { EvidenceDetails } from "../../shared/evidence";
import { GAMES } from "../../shared/games";
import type { Measures, PainterAction, PainterView } from "../../shared/games/painter";
import { type RoundLevel, roundLevels } from "../../shared/levels";
import type { Locale } from "../../shared/locale";
import { majorityLocale } from "../../shared/locale";
import { cleanLine, parseJsonObject } from "../apertus";
import { scaled } from "../clock";
import type { GameContext, GameServer } from "../engine";
import { shuffle } from "../engine";
import { allDone, languageName, SECOND } from "./common";
import { WORKS, type Work } from "./works";

/** What a player may send, checked before the game sees it. */
export const painterActions = z.object({
	type: z.literal("guess"),
	option: z.string().length(1),
}) satisfies z.ZodType<PainterAction>;

const GUESS_MS = 35 * SECOND;
const REVEAL_MS = 22 * SECOND;
/** Options per round: the painting and three others. */
const OPTIONS = 4;
/** For naming the painting, plus up to as much again for naming it early, while it is still abstract. */
const GUESS_POINTS = 100;
const APERTUS_POINTS = 100;

interface Round {
	work: Work;
	/** The works behind the letters A, B, C, D. */
	options: Work[];
	/** Letter of the painting. */
	answer: string;
	votes: Record<string, string>;
	/** Share of the guess phase still left when each player answered. */
	early: Record<string, number>;
	startedAt: number;
	/** Apertus's letter and reason; undefined while it thinks, null if it failed. */
	apertus: { key: string; why: string } | null | undefined;
	points: Record<string, number>;
}

interface State {
	phase: PainterView["phase"] | "done";
	index: number;
	/** Language Apertus explains its pick in. */
	locale: Locale;
	works: Work[];
	levels: RoundLevel[];
	round: Round;
}

type Ctx = GameContext<State>;

const letter = (i: number) => String.fromCharCode(65 + i);

/** The measures as Apertus reads them. */
export function describe(m: Measures): string {
	const palette = m.palette.map(([hue, share]) => `${hue} ${share}%`).join(", ");
	return `colours: ${palette}; brightness ${m.brightness}%; width/height ${m.ratio.toFixed(2)}`;
}

export function guessPrompt(work: Work, options: Work[], locale: Locale): string {
	return `You cannot see the painting. You only get statistics counted from its pixels:
${describe(work.measures)}
Which painting is it?
${options.map((w, i) => `${letter(i)}. ${w.title.en} by ${w.artist} (${w.year})`).join("\n")}
Reply with JSON only: {"pick": "<letter>", "why": "<at most 12 words in ${languageName(locale)}: what in the numbers points to it>"}`;
}

/** Works for a game, one per round level: famous paintings first, then the ones known mostly at home. */
export function worksFor(levels: RoundLevel[], random: () => number): Work[] {
	const shuffled = shuffle(WORKS, random);
	const chosen: Work[] = [];
	for (const level of levels) {
		const free = shuffled.filter((w) => !chosen.includes(w));
		chosen.push(free.find((w) => w.level === level) ?? (free[0] as Work));
	}
	return chosen;
}

function startRound(state: State, ctx: Ctx): State {
	const work = state.works[state.index] as Work;
	const others = shuffle(
		WORKS.filter((w) => w !== work),
		ctx.random,
	).slice(0, OPTIONS - 1);
	const options = shuffle([work, ...others], ctx.random);
	state.round = {
		work,
		options,
		answer: letter(options.indexOf(work)),
		votes: {},
		early: {},
		startedAt: ctx.now,
		apertus: undefined,
		points: {},
	};
	state.phase = "guess";
	ctx.deadline(GUESS_MS);
	askApertus(state, ctx);
	return state;
}

/** Apertus gets the same options as the players, but only the numbers of the painting. */
function askApertus(state: State, ctx: Ctx) {
	const { work, options } = state.round;
	ctx.spawn(
		() =>
			ctx.apertus.chat([{ role: "user", content: guessPrompt(work, options, state.locale) }], {
				purpose: "painter.guess",
				maxTokens: 80,
				temperature: 0.2,
			}),
		(s, result, c) => {
			const parsed = parseJsonObject<{ pick?: string; why?: string }>(result.text);
			const key = (parsed?.pick ?? result.text.match(/\b([A-D])\b/)?.[1])?.trim().toUpperCase().slice(0, 1);
			s.round.apertus = key && s.round.options[key.charCodeAt(0) - 65] ? { key, why: cleanLine(parsed?.why ?? "").slice(0, 120) } : null;
			return s.phase === "waiting" ? reveal(s, c) : s;
		},
		(s, _error, c) => {
			s.round.apertus = null;
			return s.phase === "waiting" ? reveal(s, c) : s;
		},
	);
}

/** Close the guesses; wait for Apertus if it is still thinking. */
function endGuess(state: State, ctx: Ctx): State {
	if (state.round.apertus !== undefined) return reveal(state, ctx);
	state.phase = "waiting";
	ctx.deadline(null);
	return state;
}

function reveal(state: State, ctx: Ctx): State {
	const round = state.round;
	const right = Object.keys(round.votes).filter((id) => round.votes[id] === round.answer);
	for (const id of right) {
		round.points[id] = GUESS_POINTS + Math.round(GUESS_POINTS * (round.early[id] ?? 0));
		ctx.award(id, round.points[id] as number);
	}
	if (round.apertus?.key === round.answer) ctx.awardApertus(APERTUS_POINTS);
	else if (round.apertus) for (const id of right) ctx.versus(id, "caught");
	if (round.apertus) record(state, round.apertus.key, right, ctx);
	state.phase = "reveal";
	ctx.deadline(REVEAL_MS);
	return state;
}

function record(state: State, key: string, right: string[], ctx: Ctx) {
	const round = state.round;
	const guess = round.options[key.charCodeAt(0) - 65] as Work;
	const voters = Object.keys(round.votes);
	const correct = guess === round.work;
	ctx.emit({
		round: state.index + 1,
		language: "en",
		canton: null,
		item: round.work.id,
		level: state.levels[state.index] as RoundLevel,
		topic: "art",
		prompt: describe(round.work.measures),
		modelOutput: `${guess.title.en}: ${round.apertus?.why ?? ""}`,
		score: correct ? 1 : 0,
		outcome: correct ? "right" : "wrong",
		reason: null,
		detail: {
			work: round.work.id,
			title: round.work.title.en,
			measures: round.work.measures,
			guess: guess.id,
			options: round.options.length,
			humansRight: voters.length ? right.length / voters.length : null,
		} satisfies EvidenceDetails["painter"],
		contributions: voters.map((playerId) => ({
			playerId,
			role: "guesser" as const,
			points: round.points[playerId] ?? 0,
			correct: right.includes(playerId),
		})),
		answers: [],
	});
}

function allGuessed(state: State, ctx: Ctx): boolean {
	return allDone(
		ctx.players().map((p) => p.id),
		state.round.votes,
		ctx,
	);
}

function nextRound(state: State, ctx: Ctx): State {
	state.index += 1;
	if (state.index >= state.works.length) {
		state.phase = "done";
		ctx.deadline(null);
		return state;
	}
	return startRound(state, ctx);
}

export const painter: GameServer<State, PainterAction> = {
	id: "painter",
	actions: painterActions,

	start(ctx) {
		const levels = roundLevels(ctx.level, GAMES.painter.rounds);
		const state = {
			phase: "guess",
			index: 0,
			locale: majorityLocale(ctx.players()),
			levels,
			works: worksFor(levels, ctx.random),
		} as State;
		return startRound(state, ctx);
	},

	act(state, playerId, action, ctx) {
		const round = state.round;
		// The first answer counts: its points depend on how early it came.
		if (state.phase !== "guess" || playerId in round.votes || !round.options[action.option.charCodeAt(0) - 65]) return state;
		round.votes[playerId] = action.option;
		const length = scaled(GUESS_MS);
		round.early[playerId] = Math.min(1, Math.max(0, (round.startedAt + length - ctx.now) / length));
		return allGuessed(state, ctx) ? endGuess(state, ctx) : state;
	},

	timeout(state, ctx) {
		if (state.phase === "guess") return endGuess(state, ctx);
		if (state.phase === "reveal") return nextRound(state, ctx);
		return state;
	},

	roster: (state, ctx) => (state.phase === "guess" && allGuessed(state, ctx) ? endGuess(state, ctx) : state),

	round: (state) => Math.min(state.index + 1, GAMES.painter.rounds),
	phase: (state) => state.phase,
	finished: (state) => state.phase === "done",

	view(state, viewer): PainterView | null {
		const round = state.round;
		const base = {
			image: round.work.image,
			options: round.options.map((w, i) => ({ key: letter(i), title: w.title, artist: w.artist })),
		};
		switch (state.phase) {
			case "guess":
				return { phase: "guess", ...base, done: Object.keys(round.votes), mine: viewer ? (round.votes[viewer] ?? null) : null };
			case "waiting":
				return { phase: "waiting", ...base };
			case "reveal": {
				const { year, museum, fact, measures, source } = round.work;
				return {
					phase: "reveal",
					...base,
					answer: round.answer,
					votes: round.votes,
					points: round.points,
					year,
					museum,
					fact,
					measures,
					apertus: round.apertus ?? null,
					source,
				};
			}
			default:
				return null;
		}
	},
};
