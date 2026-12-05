import { z } from "zod";
import { type EvidenceDetails, REASONS, type Reason } from "../../shared/evidence";
import { GAMES } from "../../shared/games";
import { APERTUS, type ImpostorAction, type ImpostorView } from "../../shared/games/impostor";
import { type RoundLevel, roundLevels } from "../../shared/levels";
import type { LocalizedText } from "../../shared/locale";
import { cleanLine, parseJsonObject } from "../apertus";
import { SITUATIONS, type Situation } from "../content";
import type { GameContext, GameServer } from "../engine";
import {
	admitWriters,
	allDone,
	humanAnswers,
	labelAnswers,
	languageName,
	MAX_WRITERS,
	ownOption,
	type Place,
	pickWriters,
	SECOND,
	votersOf,
	writersOf,
} from "./common";
import { type Persona, personasFor, situationsFor } from "./coverage";

/** What a player may send, checked before the game sees it. */
export const impostorActions = z.discriminatedUnion("type", [
	z.object({ type: z.literal("write"), text: z.string().trim().min(1).max(160) }),
	z.object({ type: z.literal("vote"), option: z.string() }),
]) satisfies z.ZodType<ImpostorAction>;

const WRITE_MS = 75 * SECOND;
const VOTE_MS = 40 * SECOND;
const REVEAL_MS = 14 * SECOND;
const FIND_POINTS = 100;
/** Apertus scores per voter it fooled. */
const FOOL_POINTS = 50;
/** A writer scores when nobody took their answer for Apertus: the room trusts it as human. */
const TRUSTED_POINTS = 50;

interface Round {
	place: Place;
	situation: Situation;
	writers: string[];
	answers: Record<string, string>;
	bot: string | null;
	botFailed: boolean;
	/** Option key -> author id (player id or APERTUS). */
	keys: Record<string, string>;
	order: string[];
	votes: Record<string, string>;
	points: Record<string, number>;
	comment: LocalizedText | null;
	reason: Reason | null;
	/** Id of the evidence recorded at reveal, amended once the analysis arrives. */
	evidence: string | null;
}

interface State {
	phase: ImpostorView["phase"] | "done";
	index: number;
	personas: Persona[];
	situations: Situation[];
	levels: RoundLevel[];
	round: Round;
}

type Ctx = GameContext<State>;

/** Everyone writes as themselves, so the player Apertus poses as is always among the writers. */
function writersWith(anchor: string, round: number, ctx: Ctx): string[] {
	const writers = pickWriters(ctx.players(), round);
	return writers.includes(anchor) ? writers : [anchor, ...writers.slice(0, MAX_WRITERS - 1)];
}

function newRound(state: Pick<State, "personas" | "situations">, index: number, ctx: Ctx): Round {
	const { place, player } = state.personas[index] as Persona;
	const situation = state.situations[index] as Situation;
	return {
		place,
		situation,
		writers: writersWith(player, index, ctx),
		answers: {},
		bot: null,
		botFailed: false,
		keys: {},
		order: [],
		votes: {},
		points: {},
		comment: null,
		reason: null,
		evidence: null,
	};
}

function askBot(round: Round, ctx: Ctx) {
	const { place, situation } = round;
	ctx.spawn(
		() =>
			ctx.apertus.chat(
				[
					{
						role: "system",
						content: `You are playing a party game. Each player writes a short casual text message the way they really would, in their own words. You pose as someone from ${place.town} (canton ${place.canton}, Switzerland) and must blend in so nobody notices you are an AI. Write exactly like that person would type on their phone: ${languageName(place.language)}, local words and spelling, informal, maybe lowercase, maybe a typo or an emoji. Max 20 words. Output only the message, no quotes, no explanation.`,
					},
					{ role: "user", content: `Situation: ${situation.prompt[place.locale]}` },
				],
				{ purpose: "impostor.play", maxTokens: 80, temperature: 0.9 },
			),
		(state, result, c) => {
			state.round.bot = cleanLine(result.text).slice(0, 160) || "...";
			return maybeStartVote(state, c);
		},
		(state, _error, c) => {
			state.round.botFailed = true;
			return maybeStartVote(state, c);
		},
	);
}

function startRound(state: State, ctx: Ctx): State {
	state.round = newRound(state, state.index, ctx);
	state.phase = "write";
	ctx.deadline(WRITE_MS);
	askBot(state.round, ctx);
	return state;
}

function maybeStartVote(state: State, ctx: Ctx, force = false): State {
	const round = state.round;
	if (state.phase !== "write" && state.phase !== "waiting") return state;
	if (!force && state.phase !== "waiting" && !allDone(round.writers, round.answers, ctx)) return state;
	if (round.botFailed) return nextRound(state, ctx);
	if (round.bot === null) {
		state.phase = "waiting";
		ctx.deadline(null);
		return state;
	}
	if (Object.keys(round.answers).length === 0) return nextRound(state, ctx);
	Object.assign(round, labelAnswers(round.answers, APERTUS, ctx.random));
	state.phase = "vote";
	ctx.deadline(VOTE_MS);
	return state;
}

/** Everyone votes: a vote has two options or more, so each player has one that is not theirs. */
function allVoted(state: State, ctx: Ctx): boolean {
	return allDone(
		ctx.players().map((p) => p.id),
		state.round.votes,
		ctx,
	);
}

function reveal(state: State, ctx: Ctx): State {
	const round = state.round;
	const botKey = round.order.find((k) => round.keys[k] === APERTUS) as string;
	const votes = Object.entries(round.votes);
	const finders = votes.filter(([, option]) => option === botKey).map(([id]) => id);
	const fooled = votes.length - finders.length;
	for (const id of finders) ctx.versus(id, "caught");
	const suspected = new Set(votes.flatMap(([, option]) => writersOf(round, option)));
	for (const id of finders) round.points[id] = FIND_POINTS;
	if (votes.length > 0) {
		for (const id of Object.keys(round.answers)) {
			if (!suspected.has(id)) round.points[id] = (round.points[id] ?? 0) + TRUSTED_POINTS;
		}
	}
	for (const [id, points] of Object.entries(round.points)) ctx.award(id, points);
	ctx.awardApertus(fooled * FOOL_POINTS);
	state.phase = "reveal";
	ctx.deadline(REVEAL_MS);
	const caught = finders.length * 2 >= Math.max(1, votes.length);
	round.evidence = record(state, finders, caught, ctx);
	analyse(round, caught, ctx);
	return state;
}

/** Ask Apertus why it was caught (or how it passed), for the reveal and the evidence. */
function analyse(round: Round, caught: boolean, ctx: Ctx) {
	const humans = Object.values(round.answers);
	ctx.spawn(
		() =>
			ctx.apertus.chat(
				[
					{
						role: "user",
						content: `In a party game, players texted the way they really would about the following, while the AI posed as someone from ${round.place.town}, Switzerland (people there text in ${languageName(round.place.language)}): "${round.situation.prompt.en}". An AI wrote: "${round.bot}". Humans wrote: ${humans.map((h) => `"${h}"`).join(", ")}. The AI was ${caught ? "caught" : "not caught"} by the players.
Reply with JSON only: {"reason": one of ${REASONS.map((r) => `"${r}"`).join(", ")} (the main thing that gives the AI away, "none" if nothing), "comment": {"en": "...", "fr": "...", "de": "...", "it": "..."} (one short, funny line from the AI about this round, max 15 words: ${caught ? "self-deprecating, since it was caught" : "a little smug, since nobody caught it"})}`,
					},
				],
				{ purpose: "impostor.analyse", maxTokens: 220, temperature: 0.7 },
			),
		(s, result, c) => {
			const parsed = parseJsonObject<{ reason?: string; comment?: Partial<LocalizedText> }>(result.text);
			if (parsed?.reason && (REASONS as readonly string[]).includes(parsed.reason)) round.reason = parsed.reason as Reason;
			const comment = parsed?.comment;
			if (comment?.en) {
				// The quip is party banter, not evidence: long dashes become the plain dash the rest of the site uses.
				const plain = (text: string) => text.replace(/\s*[\u2014\u2013]\s*/g, " - ");
				const en = plain(comment.en);
				round.comment = {
					en,
					fr: comment.fr ? plain(comment.fr) : en,
					de: comment.de ? plain(comment.de) : en,
					it: comment.it ? plain(comment.it) : en,
				};
			}
			if (round.evidence) c.amend(round.evidence, { reason: round.reason, detail: { comment: round.comment } });
			return s;
		},
		(s) => s,
	);
}

function record(state: State, finders: string[], caught: boolean, ctx: Ctx): string {
	const round = state.round;
	const voteCount = Object.keys(round.votes).length;
	const votesFor = (playerId: string) => {
		const key = ownOption(round, playerId);
		return Object.values(round.votes).filter((v) => v === key).length;
	};
	return ctx.emit({
		round: state.index + 1,
		language: round.place.language,
		canton: round.place.canton,
		item: round.situation.id,
		level: state.levels[state.index] as RoundLevel,
		topic: "dialect",
		prompt: round.situation.prompt[round.place.locale],
		modelOutput: round.bot ?? "",
		score: voteCount === 0 ? 1 : 1 - finders.length / voteCount,
		outcome: caught ? "caught" : "passed",
		reason: round.reason,
		detail: {
			situation: round.situation.id,
			town: round.place.town,
			options: round.order.length,
			voters: voteCount,
		} satisfies EvidenceDetails["impostor"],
		contributions: [
			...Object.keys(round.answers).map((playerId) => ({
				playerId,
				role: "writer" as const,
				points: (round.points[playerId] ?? 0) - (finders.includes(playerId) ? FIND_POINTS : 0),
				correct: null,
			})),
			...Object.keys(round.votes).map((playerId) => ({
				playerId,
				role: "voter" as const,
				points: finders.includes(playerId) ? FIND_POINTS : 0,
				correct: finders.includes(playerId),
			})),
		],
		answers: humanAnswers(round.answers, votesFor),
	});
}

function nextRound(state: State, ctx: Ctx): State {
	state.index += 1;
	if (state.index >= GAMES.impostor.rounds) {
		state.phase = "done";
		ctx.deadline(null);
		return state;
	}
	return startRound(state, ctx);
}

export const impostor: GameServer<State, ImpostorAction> = {
	id: "impostor",
	actions: impostorActions,

	start(ctx) {
		const rounds = GAMES.impostor.rounds;
		const levels = roundLevels(ctx.level, rounds);
		const state = {
			phase: "write",
			index: 0,
			levels,
			personas: personasFor(ctx.players(), rounds, ctx.random),
			situations: situationsFor(SITUATIONS, levels, ctx.random),
		} as State;
		return startRound(state, ctx);
	},

	act(state, playerId, action, ctx) {
		const round = state.round;
		if (action.type === "write" && state.phase === "write" && round.writers.includes(playerId)) {
			round.answers[playerId] = action.text;
			return maybeStartVote(state, ctx);
		}
		if (action.type === "vote" && state.phase === "vote") {
			if (!Object.hasOwn(round.keys, action.option) || writersOf(round, action.option).includes(playerId)) return state;
			round.votes[playerId] = action.option;
			if (allVoted(state, ctx)) return reveal(state, ctx);
		}
		return state;
	},

	timeout(state, ctx) {
		switch (state.phase) {
			case "write":
				return maybeStartVote(state, ctx, true);
			case "waiting":
				return state;
			case "vote":
				return reveal(state, ctx);
			case "reveal":
				return nextRound(state, ctx);
			default:
				return state;
		}
	},

	roster(state, ctx) {
		if (state.phase === "write") {
			admitWriters(state.round.writers, ctx);
			return maybeStartVote(state, ctx);
		}
		if (state.phase === "vote" && allVoted(state, ctx)) return reveal(state, ctx);
		return state;
	},

	round: (state) => Math.min(state.index + 1, GAMES.impostor.rounds),
	phase: (state) => state.phase,
	finished: (state) => state.phase === "done",

	view(state, viewer): ImpostorView | null {
		const round = state.round;
		const place = { canton: round.place.canton, town: round.place.town };
		const prompt = round.situation.prompt;
		const own = viewer ? ownOption(round, viewer) : null;
		switch (state.phase) {
			case "write":
				return {
					phase: "write",
					place,
					prompt,
					writers: round.writers,
					done: Object.keys(round.answers),
					mine: viewer ? (round.answers[viewer] ?? null) : null,
				};
			case "waiting":
				return { phase: "waiting", place, prompt };
			case "vote":
				return {
					phase: "vote",
					place,
					prompt,
					options: round.order.map((key) => ({ key, text: textOf(round, key) })),
					own,
					mine: viewer ? (round.votes[viewer] ?? null) : null,
					done: Object.keys(round.votes),
				};
			case "reveal": {
				const bot = round.order.find((k) => round.keys[k] === APERTUS) as string;
				const voteCount = Object.keys(round.votes).length;
				const found = Object.values(round.votes).filter((v) => v === bot).length;
				return {
					phase: "reveal",
					place,
					prompt,
					options: round.order.map((key) => ({
						key,
						text: textOf(round, key),
						authors: writersOf(round, key),
						voters: votersOf(round.votes, key),
					})),
					bot,
					caught: found * 2 >= Math.max(1, voteCount),
					points: round.points,
					comment: round.comment,
					reason: round.reason,
				};
			}
			default:
				return null;
		}
	},
};

function textOf(round: Round, key: string): string {
	const author = round.keys[key];
	return author === APERTUS ? (round.bot ?? "") : (round.answers[author ?? ""] ?? "");
}
