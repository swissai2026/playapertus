import { z } from "zod";
import type { EvidenceDetails, Topic } from "../../shared/evidence";
import { GAMES } from "../../shared/games";
import { CHECKS, type Check, type TourAction, type TourCard, type TourView, VERDICTS, type Verdict } from "../../shared/games/tour";
import { type RoundLevel, roundLevels } from "../../shared/levels";
import type { Locale } from "../../shared/locale";
import { majorityLocale, pick } from "../../shared/locale";
import { parseJsonObject } from "../apertus";
import { EXPRESSIONS, type Expression, TRAPS, type Trap } from "../content";
import type { GameContext, GamePlayer, GameServer } from "../engine";
import { shuffle } from "../engine";
import { allDone, languageName, normalizeWord, SECOND } from "./common";
import { canKnow, canTell, fairExpressions, trapsFor } from "./coverage";

/** What a player may send, checked before the game sees it. */
export const tourActions = z.object({ type: z.literal("verdict"), verdict: z.enum(VERDICTS) }) satisfies z.ZodType<TourAction>;

const EXPLAIN_MS = 30 * SECOND;
const VERDICT_MS = 25 * SECOND;
/** The longest the room waits for Apertus to check its own explanation. */
const CHECK_MS = 15 * SECOND;
const REVEAL_MS = 16 * SECOND;

/** A "Not quite" on a trap, or on an explanation that really is wrong. */
const SPOT_POINTS = 150;
/** A "Sounds right" on an explanation that really is right. */
const AGREE_POINTS = 100;
/** Any firm verdict on an explanation that is only partly right. */
const PARTLY_POINTS = 50;
/** "No idea" is always safe, and never worth much. */
const UNSURE_POINTS = 20;
/** Apertus, for an explanation that matches the reference, or partly does. */
const APERTUS_RIGHT_POINTS = 100;
const APERTUS_PARTLY_POINTS = 50;

/** Longest explanation shown: two short sentences. */
const TEXT_MAX = 320;
/** A share of the verdicts at or above which the room accepts the card, and at or below which it rejects it. */
const ACCEPT_SHARE = 2 / 3;
const REJECT_SHARE = 1 / 3;

type Item = Expression | Trap;

interface Round {
	item: Item;
	/** What the card says: Apertus's explanation, or the trap's claim. Null while Apertus is still writing. */
	text: string | null;
	verdicts: Record<string, Verdict>;
	/** Apertus's check of its explanation: undefined while it thinks, null for a trap or when it failed. */
	auto: Check | null | undefined;
	/** Players who could know the card, once it is revealed. */
	scope: string[];
	points: Record<string, number>;
}

interface State {
	phase: TourView["phase"] | "done";
	index: number;
	/** The card, the claim and the reference all read in this language. */
	locale: Locale;
	items: Item[];
	levels: RoundLevel[];
	round: Round;
}

type Ctx = GameContext<State>;

/** Words that make a fair card: well sourced, translated, and not a number. */
const PLAYABLE = EXPRESSIONS.filter((e) => e.confidence === "high" && e.category !== "number" && e.meaning.en);

const isTrap = (item: Item): item is Trap => "claim" in item;

/**
 * Which rounds are traps: one or two of a game, about a quarter on average. The first round is always real,
 * and two traps never come one after the other, so the room cannot count on the rhythm.
 */
export function trapRounds(rounds: number, random: () => number): number[] {
	const wanted = random() < 0.5 ? 1 : 2;
	const picked: number[] = [];
	for (const i of shuffle(
		Array.from({ length: rounds - 1 }, (_, n) => n + 1),
		random,
	)) {
		if (picked.length < wanted && picked.every((j) => Math.abs(j - i) > 1)) picked.push(i);
	}
	return picked.sort((a, b) => a - b);
}

/** How the table's points and the verdict combine. Right means the explanation matches, or the claim is a trap. */
export function verdictPoints(verdict: Verdict, truth: "right" | "wrong" | "partly"): number {
	if (verdict === "unsure") return UNSURE_POINTS;
	if (truth === "partly") return PARTLY_POINTS;
	if (verdict === "ok") return truth === "right" ? AGREE_POINTS : 0;
	return truth === "wrong" ? SPOT_POINTS : 0;
}

/** What a firm verdict is judged against: a trap is always wrong, an explanation by Apertus's own check. */
function truthOf(round: Round): "right" | "wrong" | "partly" {
	if (isTrap(round.item)) return "wrong";
	return round.auto === "match" ? "right" : round.auto === "wrong" ? "wrong" : "partly";
}

function titleOf(state: State, item: Item): string {
	return isTrap(item) ? pick(item.title, state.locale) : item.term;
}

function startRound(state: State, ctx: Ctx): State {
	const item = state.items[state.index] as Item;
	state.round = { item, text: null, verdicts: {}, auto: undefined, scope: [], points: {} };
	if (isTrap(item)) {
		state.round.text = pick(item.claim, state.locale);
		state.round.auto = null;
		return openVerdict(state, ctx);
	}
	state.phase = "explain";
	ctx.deadline(EXPLAIN_MS);
	askExplanation(state, item, ctx);
	return state;
}

function openVerdict(state: State, ctx: Ctx): State {
	state.phase = "verdict";
	ctx.deadline(VERDICT_MS);
	return state;
}

/** Apertus explains the word without seeing the reference, so what it says is its own. */
function askExplanation(state: State, word: Expression, ctx: Ctx) {
	const index = state.index;
	const language = languageName(state.locale);
	ctx.spawn(
		() =>
			ctx.apertus.chat(
				[
					{
						role: "user",
						content: `You are a friendly tour guide in Switzerland. Explain the ${word.variety} ${word.category === "idiom" ? "saying" : "word"} "${word.term}" (used in the Swiss cantons ${word.cantons.join(", ")}) to a visitor. Write in ${language}, in at most two short sentences, and do not repeat the word's language back. Reply with JSON only: {"explanation": "<text>"}`,
					},
				],
				{ purpose: "tour.explain", maxTokens: 160, temperature: 0.3 },
			),
		(s, result, c) => {
			if (s.phase !== "explain" || s.index !== index) return s;
			const text = parseJsonObject<{ explanation?: unknown }>(result.text)?.explanation;
			if (typeof text !== "string" || !text.trim()) return nextRound(s, c);
			s.round.text = text.trim().slice(0, TEXT_MAX);
			askCheck(s, word, c);
			return openVerdict(s, c);
		},
		(s, _error, c) => (s.phase === "explain" && s.index === index ? nextRound(s, c) : s),
	);
}

/** Apertus compares its explanation with the reference while the room votes. The check is advice for scoring, never the outcome. */
function askCheck(state: State, word: Expression, ctx: Ctx) {
	const index = state.index;
	const text = state.round.text as string;
	ctx.spawn(
		() =>
			ctx.apertus.chat(
				[
					{
						role: "user",
						content: `The ${word.variety} word "${word.term}" really means: "${word.meaning.en}". A guide explained it like this: "${text}". Does the explanation give the same meaning? Answer "match" if it does, "partly" if it is close but misses or adds something important, "wrong" if it means something else. Reply with JSON only: {"verdict": "match" | "partly" | "wrong"}`,
					},
				],
				{ purpose: "tour.judge", maxTokens: 40, temperature: 0 },
			),
		(s, result, c) => settleCheck(s, parseCheck(result.text), index, c),
		(s, _error, c) => settleCheck(s, null, index, c),
	);
}

function parseCheck(text: string): Check | null {
	const said = parseJsonObject<{ verdict?: unknown }>(text)?.verdict;
	return CHECKS.find((c) => c === said) ?? null;
}

function settleCheck(state: State, check: Check | null, index: number, ctx: Ctx): State {
	if (state.index !== index) return state;
	state.round.auto = check;
	return state.phase === "waiting" ? reveal(state, ctx) : state;
}

function allVoted(state: State, ctx: Ctx): boolean {
	return allDone(
		ctx.players().map((p) => p.id),
		state.round.verdicts,
		ctx,
	);
}

/** Close the verdicts; wait a little for Apertus's check if it is still thinking. */
function endVerdict(state: State, ctx: Ctx): State {
	if (state.round.auto !== undefined) return reveal(state, ctx);
	state.phase = "waiting";
	ctx.deadline(CHECK_MS);
	return state;
}

function reveal(state: State, ctx: Ctx): State {
	const round = state.round;
	const truth = truthOf(round);
	round.scope = ctx
		.players()
		.filter((p) => knows(p, round.item))
		.map((p) => p.id);
	for (const [id, verdict] of Object.entries(round.verdicts)) {
		round.points[id] = verdictPoints(verdict, truth);
		ctx.award(id, round.points[id] as number);
		if (round.points[id] === SPOT_POINTS) ctx.versus(id, "caught");
	}
	if (round.auto === "match") ctx.awardApertus(APERTUS_RIGHT_POINTS);
	else if (round.auto === "partly") ctx.awardApertus(APERTUS_PARTLY_POINTS);
	record(state, ctx);
	state.phase = "reveal";
	ctx.deadline(REVEAL_MS);
	return state;
}

function knows(player: GamePlayer, item: Item): boolean {
	return isTrap(item) ? canTell(player, item) : canKnow(player, item);
}

function topicOf(item: Item): Topic {
	if (isTrap(item)) return { word: "vocabulary", saying: "idiom", custom: "traditions", place: "places" }[item.kind] as Topic;
	return item.category === "idiom" ? "idiom" : item.category === "food" ? "food" : "vocabulary";
}

/** Share of firm verdicts that accept the card, from the players who could know it if any gave one. */
function acceptance(round: Round): { share: number | null; inScope: number } {
	const firm = Object.entries(round.verdicts).filter(([, v]) => v !== "unsure");
	const local = firm.filter(([id]) => round.scope.includes(id));
	const counted = local.length > 0 ? local : firm;
	if (counted.length === 0) return { share: null, inScope: 0 };
	return { share: counted.filter(([, v]) => v === "ok").length / counted.length, inScope: local.length };
}

function record(state: State, ctx: Ctx) {
	const round = state.round;
	const { item } = round;
	const trap = isTrap(item);
	const { share, inScope } = acceptance(round);
	const verdicts = { ok: 0, wrong: 0, unsure: 0 };
	for (const verdict of Object.values(round.verdicts)) verdicts[verdict] += 1;
	// With no firm verdict, Apertus's own check stands in for the room.
	const score = trap ? 0.5 : (share ?? (round.auto === "match" ? 1 : round.auto === "wrong" ? 0 : round.auto === "partly" ? 0.5 : null));
	if (score === null || (trap && Object.keys(round.verdicts).length === 0)) return;
	// A trap says nothing about Apertus: it is neither right nor wrong there.
	const outcome = trap ? "close" : score >= ACCEPT_SHARE ? "right" : score <= REJECT_SHARE ? "wrong" : "close";
	const truth = truthOf(round);
	ctx.emit({
		round: state.index + 1,
		language: item.language ?? state.locale,
		canton: !trap && item.cantons.length <= 2 ? (item.cantons[0] ?? null) : null,
		item: item.id,
		level: state.levels[state.index] as RoundLevel,
		topic: topicOf(item),
		prompt: titleOf(state, item),
		modelOutput: round.text as string,
		score,
		outcome,
		reason: outcome === "wrong" ? "meaning" : "none",
		detail: {
			item: item.id,
			trap,
			card: trap ? item.kind : item.category === "idiom" ? "saying" : "word",
			reference: pick(referenceOf(item), state.locale),
			locale: state.locale,
			verdicts,
			inScope,
			auto: trap ? null : (round.auto ?? null),
		} satisfies EvidenceDetails["tour"],
		contributions: Object.entries(round.verdicts).map(([playerId, verdict]) => ({
			playerId,
			role: "voter" as const,
			points: round.points[playerId] ?? 0,
			correct: verdict === "unsure" || truth === "partly" ? null : (verdict === "wrong") === (truth === "wrong"),
		})),
		answers: [],
	});
}

function referenceOf(item: Item) {
	return isTrap(item) ? item.truth : item.meaning;
}

function nextRound(state: State, ctx: Ctx): State {
	state.index += 1;
	if (state.index >= GAMES.tour.rounds) {
		state.phase = "done";
		ctx.deadline(null);
		return state;
	}
	return startRound(state, ctx);
}

function cardOf(state: State): TourCard {
	return { title: titleOf(state, state.round.item) };
}

export const tour: GameServer<State, TourAction> = {
	id: "tour",
	actions: tourActions,

	start(ctx) {
		const rounds = GAMES.tour.rounds;
		const players = ctx.players();
		const levels = roundLevels(ctx.level, rounds);
		const traps = trapRounds(rounds, ctx.random);
		const words = fairExpressions(PLAYABLE, players, levels, ctx.random);
		// A trap never names a word that is a real card in the same game.
		const used = new Set(words.map((w) => normalizeWord(w.term)));
		const pool = TRAPS.filter((t) => !used.has(normalizeWord(t.title.en)));
		const chosen = trapsFor(
			pool,
			players,
			traps.map((i) => levels[i] as RoundLevel),
			ctx.random,
		);
		const items: Item[] = words.map((word, i) => (traps.includes(i) ? (chosen[traps.indexOf(i)] as Trap) : word));
		const state = { phase: "explain", index: 0, locale: majorityLocale(players), levels, items } as State;
		return startRound(state, ctx);
	},

	act(state, playerId, action, ctx) {
		if (state.phase !== "verdict") return state;
		state.round.verdicts[playerId] = action.verdict;
		return allVoted(state, ctx) ? endVerdict(state, ctx) : state;
	},

	timeout(state, ctx) {
		switch (state.phase) {
			case "explain":
				return nextRound(state, ctx);
			case "verdict":
				return endVerdict(state, ctx);
			case "waiting":
				return reveal(state, ctx);
			case "reveal":
				return nextRound(state, ctx);
			default:
				return state;
		}
	},

	roster(state, ctx) {
		return state.phase === "verdict" && allVoted(state, ctx) ? endVerdict(state, ctx) : state;
	},

	round: (state) => Math.min(state.index + 1, GAMES.tour.rounds),
	phase: (state) => state.phase,
	finished: (state) => state.phase === "done",

	view(state, viewer): TourView | null {
		const round = state.round;
		const card = cardOf(state);
		const text = round.text ?? "";
		switch (state.phase) {
			case "explain":
				return { phase: "explain", card };
			case "verdict":
				return { phase: "verdict", card, text, mine: viewer ? (round.verdicts[viewer] ?? null) : null, done: Object.keys(round.verdicts) };
			case "waiting":
				return { phase: "waiting", card, text };
			case "reveal": {
				const { item } = round;
				const trap = isTrap(item);
				return {
					phase: "reveal",
					card,
					text,
					trap,
					reference: referenceOf(item),
					example: trap ? null : (item.example ?? null),
					language: item.language,
					cantons: item.cantons,
					source: trap ? null : item.source,
					check: round.auto ?? null,
					verdicts: {
						ok: ids(round, "ok"),
						wrong: ids(round, "wrong"),
						unsure: ids(round, "unsure"),
					},
					inScope: round.scope,
					points: round.points,
				};
			}
			default:
				return null;
		}
	},
};

function ids(round: Round, verdict: Verdict): string[] {
	return Object.entries(round.verdicts)
		.filter(([, v]) => v === verdict)
		.map(([id]) => id);
}
