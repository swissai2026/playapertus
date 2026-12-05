/**
 * Simulated seed database: real games against the real Apertus endpoint,
 * played by a simulated population, written to the local D1 with
 * `source = "sim"` so the findings page can show, hide or compare it.
 *
 *   bun scripts/simulate.ts [--games 40] [--players 80] [--days 42] [--parallel 3] [--calls 2]
 *                           [--consent 0.75] [--noise 0.1] [--seed 1] [--batch 1] [--reset]
 *
 * The population depends only on --seed; games depend on --batch too, so a
 * later batch adds games for the same people without --reset.
 *
 * Players come from cantons in proportion to population. Each has a skill
 * that rises for content from their own canton and language region, so the
 * map shows what a real population would: locals see through Apertus where
 * it gets their region wrong.
 */
import { getPlatformProxy } from "wrangler";
import { type Apertus, type CallRecord, createApertus } from "../src/server/apertus";
import { amendEvidence, recordCall, recordEvidence, recordGame, upsertPlayer } from "../src/server/db/store";
import { type EvidenceDraft, type GamePlayer, mulberry32 } from "../src/server/engine";
import { GAME_SERVERS } from "../src/server/games";
import { GameRunner } from "../src/server/runner";
import { CANTONS, type CantonCode, canton } from "../src/shared/cantons";
import type { Evidence } from "../src/shared/evidence";
import { GAME_IDS, type GameId } from "../src/shared/games";
import { TRUTH } from "../src/shared/games/bluff";
import { APERTUS } from "../src/shared/games/impostor";
import { defaultLanguages } from "../src/shared/languages";
import { LEVELS } from "../src/shared/levels";
import type { Locale } from "../src/shared/locale";
import { hasLogprobs, MODEL_IDS } from "../src/shared/models";
import { parseArgs } from "./args";

const args = parseArgs();
const GAMES = Number(args.get("games") ?? 40);
const POPULATION = Number(args.get("players") ?? 80);
const DAYS = Number(args.get("days") ?? 42);
const PARALLEL = Number(args.get("parallel") ?? 3);
/** Model requests in flight at once, across all games, to stay under the endpoint's rate limit. */
const CALLS = Number(args.get("calls") ?? 2);
const CONSENT = Number(args.get("consent") ?? 0.75);
const NOISE = Number(args.get("noise") ?? 0.1);
const SEED = Number(args.get("seed") ?? 1);
const BATCH = Number(args.get("batch") ?? 1);
/** Drawn from the population stream first, then switched to the batch's game stream. */
let random = mulberry32(SEED);

const pick = <T>(items: readonly T[]): T => items[Math.floor(random() * items.length)] as T;
const chance = (p: number) => random() < p;

/** A pick in proportion to `weight`. */
function weighted<T>(items: readonly T[], weight: (item: T) => number): T {
	let r = random() * items.reduce((n, item) => n + weight(item), 0);
	for (const item of items) {
		r -= weight(item);
		if (r <= 0) return item;
	}
	return items[items.length - 1] as T;
}

type Region = "gsw" | "fr" | "it" | "rm";

function regionOf(code: CantonCode): Region {
	const main = canton(code).languages[0] ?? "de";
	return main === "de" ? "gsw" : main;
}

/** Casual lines as locals text them; simulated, never shown as real answers. */
const LINES: Record<Region, string[]> = {
	gsw: [
		"bin grad no im zug, bstell mer es bier",
		"hoi zäme, bin glii dä",
		"sorry, chume es bitzeli spöter",
		"isch guet, mir gseh öis am sächsi",
		"hesch no es ticket für morn?",
		"merci viu mau, das isch mega lieb",
		"chasch mer schnäll aalüte?",
		"ha kei ahnig, frog doch de reto",
		"es schiffet scho wieder, nimm en schirm mit",
		"gömmer no eis go zieh?",
	],
	fr: [
		"chuis en retard de 10 min, commande-moi une bière stp",
		"ça joue, j'arrive tout de suite",
		"t'as encore un billet pour demain?",
		"merci, t'es un amour",
		"on se retrouve à septante-cinq pile?",
		"il roille dehors, prends un parapluie",
		"je dois encore poutzer l'appart avant",
		"tu viens boire un verre après le boulot?",
		"aucune idée, demande à Noémie",
		"à tout de suite, je suis au giratoire",
	],
	it: [
		"arrivo tra dieci minuti, ordinami una birra",
		"ciao a tutti, sono quasi lì",
		"scusa, sono in ritardo col treno",
		"grazie mille, sei un tesoro",
		"hai ancora un biglietto per domani?",
		"piove di nuovo, prendi l'ombrello",
		"andiamo a bere qualcosa dopo?",
		"non so, chiedi a Chiara",
		"ci vediamo al grotto alle sette",
		"devo ancora fare la spesa alla Migros",
	],
	rm: [
		"jau sun anc en tren, vegn bainbaud",
		"allegra, sun prest là",
		"perstgisa, sun en retard",
		"grazia fitg, ti es in tesor",
		"ans vesain a las set",
		"i plova puspè, prenda in parisol",
	],
};

/** Plausible fake meanings for Bluff, in the table's language. */
const FAKE_MEANINGS: Record<Locale, string[]> = {
	en: [
		"a small cake eaten at weddings",
		"to complain about the weather",
		"a lazy afternoon nap",
		"the last train home",
		"a nosy neighbour",
		"to tidy up in a hurry",
		"a cheap bottle of wine",
		"to leave a party without saying goodbye",
	],
	fr: [
		"un petit gâteau de mariage",
		"se plaindre de la météo",
		"une sieste paresseuse",
		"le dernier train du soir",
		"un voisin trop curieux",
		"ranger à toute vitesse",
		"une bouteille de vin bon marché",
		"partir d'une fête sans dire au revoir",
	],
	de: [
		"ein kleiner Hochzeitskuchen",
		"über das Wetter jammern",
		"ein fauler Mittagsschlaf",
		"der letzte Zug nach Hause",
		"ein neugieriger Nachbar",
		"in aller Eile aufräumen",
		"eine billige Flasche Wein",
		"ein Fest ohne Abschied verlassen",
	],
	it: [
		"un piccolo dolce da matrimonio",
		"lamentarsi del tempo",
		"un pisolino pigro",
		"l'ultimo treno per casa",
		"un vicino ficcanaso",
		"riordinare in fretta",
		"una bottiglia di vino economico",
		"lasciare una festa senza salutare",
	],
};

const NAMES: Record<Region, string[]> = {
	gsw: ["Heidi", "Ueli", "Reto", "Jonas", "Lea", "Nina", "Fabian", "Seraina", "Marco", "Anja", "Beat", "Corinne"],
	fr: ["Noémie", "Léa", "Julien", "Maxime", "Chloé", "Loïc", "Camille", "Yannick", "Mathilde", "Bastien"],
	it: ["Chiara", "Mattia", "Giulia", "Luca", "Sara", "Nicola", "Elena", "Davide"],
	rm: ["Gian", "Ladina", "Flurin", "Mengia"],
};

interface SimPlayer extends GamePlayer {
	canton: CantonCode;
	region: Region;
	skill: number;
	/** How often they play, heavy-tailed: most play now and then, a few are regulars. */
	activity: number;
	handle: string | null;
	credit: boolean;
}

function weightedCanton(): CantonCode {
	return weighted(CANTONS, (c) => c.population).code;
}

function population(): SimPlayer[] {
	return Array.from({ length: POPULATION }, (_, i) => {
		const code = weightedCanton();
		const region = regionOf(code);
		const name = pick(NAMES[region]);
		const locale: Locale = region === "gsw" || region === "rm" ? "de" : region;
		const handle = chance(0.4)
			? `${name
					.normalize("NFD")
					.replace(/[^a-zA-Z]/g, "")
					.toLowerCase()}_${code.toLowerCase()}${i}`
			: null;
		return {
			id: `sim-${i}`,
			name,
			canton: code,
			region,
			locale,
			languages: defaultLanguages(code, locale),
			share: chance(CONSENT),
			connected: true,
			skill: 0.35 + random() * 0.45,
			activity: Math.min(25, (1 - mulberry32(SEED * 100_003 + i)()) ** -1.3),
			handle,
			credit: handle !== null && chance(0.8),
		};
	});
}

/** How likely this player sees the truth about content from `about`. */
function skillFor(p: SimPlayer, about: CantonCode | null): number {
	if (!about) return p.skill;
	const bonus = about === p.canton ? 0.3 : regionOf(about) === p.region ? 0.15 : -0.15;
	return Math.min(0.95, Math.max(0.05, p.skill + bonus));
}

/** A vote that finds `truth` with the player's skill, and is otherwise a wrong pick (or noise). */
function judge(p: SimPlayer, options: string[], truth: string | null, about: CantonCode | null): string | null {
	if (!options.length) return null;
	if (truth === null || !options.includes(truth) || chance(NOISE)) return pick(options);
	if (chance(skillFor(p, about))) return truth;
	const wrong = options.filter((o) => o !== truth);
	return wrong.length ? pick(wrong) : truth;
}

type View = Record<string, unknown> & { phase: string };
/** The parts of each game's hidden state a simulated player peeks at; each game uses only its own. */
interface Hidden {
	locale: Locale;
	keys: Record<string, number>;
	rounds: number[];
	index: number;
	round: {
		keys: Record<string, string>;
		place: { canton: CantonCode; language: string };
		word: { cantons?: CantonCode[] };
		item: { cantons?: CantonCode[]; claim?: unknown };
		auto: string | null | undefined;
		canton: CantonCode;
		apertus: { word: string; probability: number }[] | null | undefined;
		answer: string;
	};
}

/** What a simulated player does, reading the hidden game state only to decide how often they are right. */
function move(game: GameId, view: View, state: Hidden, p: SimPlayer): unknown {
	const keys = (options: unknown) => ((options as { key: string }[] | undefined) ?? []).map((o) => o.key).filter((k) => k !== view.own);
	switch (view.phase) {
		case "write": {
			const writers = (view.writers as string[] | undefined) ?? (typeof view.subject === "string" ? [view.subject] : [p.id]);
			if (!writers.includes(p.id) || view.mine) return null;
			if (game === "bluff") return { type: "write", text: pick(FAKE_MEANINGS[state.locale]) };
			if (game === "cliche") {
				// The words that fit the blank, as Apertus weighs them but flatter: people agree less than a model's top pick.
				const words = state.round.apertus;
				return words?.length ? { type: "write", text: weighted(words, (w) => Math.sqrt(w.probability)).word } : null;
			}
			const region = game === "impostor" ? (state.round.place.language as Region) : p.region;
			return { type: "write", text: pick(LINES[region] ?? LINES[p.region]) };
		}
		case "vote": {
			if (view.mine !== null) return null;
			const options = keys(view.options);
			if (game === "impostor") {
				const truth = options.find((k) => state.round.keys[k] === APERTUS) ?? null;
				return { type: "vote", option: judge(p, options, truth, state.round.place.canton) };
			}
			if (game === "bluff") {
				const truth = options.find((k) => state.round.keys[k] === TRUTH) ?? null;
				return { type: "vote", option: judge(p, options, truth, state.round.word.cantons?.[0] ?? null) };
			}
			return options.length ? { type: "vote", option: pick(options) } : null;
		}
		case "verdict": {
			if (view.mine !== null) return null;
			// A trap, or an explanation Apertus's own check found wrong, is the one to turn down.
			const flawed = state.round.item.claim !== undefined || state.round.auto === "wrong";
			const right = flawed ? "wrong" : "ok";
			if (chance(0.15)) return { type: "verdict", verdict: "unsure" };
			const verdict = chance(skillFor(p, state.round.item.cantons?.[0] ?? null)) ? right : flawed ? "ok" : "wrong";
			return { type: "verdict", verdict };
		}
		case "match": {
			const options = keys(view.options);
			if (view.author === p.id || view.mine !== null || !options.length) return null;
			const current = state.rounds[state.index];
			const truth = options.find((k) => state.keys[k] === current) ?? null;
			return { type: "match", option: judge(p, options, truth, null) };
		}
		case "guess": {
			if (view.subject === p.id || view.mine !== null) return null;
			if (game === "painter") return { type: "guess", option: judge(p, keys(view.options), state.round.answer, null) };
			const truth: CantonCode = state.round.canton;
			if (chance(skillFor(p, truth))) return { type: "guess", canton: truth };
			const near = CANTONS.filter((c) => regionOf(c.code) === regionOf(truth) && c.code !== truth);
			return { type: "guess", canton: (near.length && chance(0.6) ? pick(near) : pick(CANTONS)).code };
		}
		default:
			return null;
	}
}

/** A start time in the last DAYS days, mostly evenings and weekends. */
function startTime(): number {
	const day = new Date(Date.now() - Math.floor(random() * DAYS) * 86_400_000);
	const weekend = day.getDay() === 0 || day.getDay() === 6;
	const hour = weekend ? 13 + Math.floor(random() * 10) : chance(0.75) ? 18 + Math.floor(random() * 5) : 12 + Math.floor(random() * 2);
	day.setHours(hour, Math.floor(random() * 60), 0, 0);
	return Math.min(day.getTime(), Date.now() - 60_000);
}

/** A table of friends: mostly from one region, sometimes a mixed group. */
function byActivity(pool: SimPlayer[]): SimPlayer {
	let r = random() * pool.reduce((n, p) => n + p.activity, 0);
	for (const p of pool) {
		r -= p.activity;
		if (r <= 0) return p;
	}
	return pool[pool.length - 1] as SimPlayer;
}

function table(people: SimPlayer[]): SimPlayer[] {
	const size = 3 + Math.floor(random() * 4);
	const home = byActivity(people).region;
	const pool = chance(0.7) ? people.filter((p) => p.region === home) : people;
	const chosen = new Set<SimPlayer>();
	while (chosen.size < Math.min(size, pool.length)) chosen.add(byActivity(pool));
	return [...chosen];
}

let inFlight = 0;
const waiting: (() => void)[] = [];
/** The endpoint limits requests per time window; after a 429 every call waits until this time. */
let pausedUntil = 0;
let cooldownMs = 30_000;
const MAX_COOLDOWN_MS = 5 * 60_000;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const rateLimited = (error: unknown) => (error as { status?: number }).status === 429;

/** Run `work` once a call slot is free, waiting out rate limits instead of failing the round. */
async function limited<T>(work: () => Promise<T>): Promise<T> {
	for (;;) {
		if (inFlight >= CALLS) await new Promise<void>((resolve) => waiting.push(resolve));
		inFlight += 1;
		try {
			while (Date.now() < pausedUntil) await sleep(pausedUntil - Date.now());
			const result = await work();
			cooldownMs = 30_000;
			return result;
		} catch (error) {
			if (!rateLimited(error) || cooldownMs > MAX_COOLDOWN_MS) throw error;
			if (Date.now() >= pausedUntil) {
				pausedUntil = Date.now() + cooldownMs;
				console.log(`rate limited, pausing ${cooldownMs / 1000}s`);
				cooldownMs *= 2;
			}
		} finally {
			inFlight -= 1;
			waiting.shift()?.();
		}
	}
}

function throttled(apertus: Apertus): Apertus {
	return {
		...apertus,
		chat: (...a) => limited(() => apertus.chat(...a)),
		complete: (...a) => limited(() => apertus.complete(...a)),
	};
}

const { env, dispose } = await getPlatformProxy<Env>({ configPath: "wrangler.jsonc" });
const DB = env.DB;

if (args.has("reset")) {
	await DB.batch([
		DB.prepare("DELETE FROM contributions WHERE evidence_id IN (SELECT id FROM evidence WHERE source = 'sim')"),
		DB.prepare("DELETE FROM answers WHERE evidence_id IN (SELECT id FROM evidence WHERE source = 'sim')"),
		DB.prepare("DELETE FROM evidence WHERE source = 'sim'"),
		DB.prepare("DELETE FROM games WHERE source = 'sim'"),
		DB.prepare("DELETE FROM calls WHERE source = 'sim'"),
		DB.prepare("DELETE FROM players WHERE source = 'sim'"),
	]);
	console.log("removed previous simulated rows");
}

const people = population();
random = mulberry32(SEED * 7919 + BATCH);
for (const p of people) {
	await upsertPlayer(DB, p);
	await DB.prepare("UPDATE players SET source = 'sim' WHERE id = ?").bind(p.id).run();
	if (p.handle)
		await DB.prepare("UPDATE players SET handle = ?, credit = ? WHERE id = ?")
			.bind(p.handle, p.credit ? 1 : 0, p.id)
			.run();
}

async function simulate(n: number) {
	const game = GAME_IDS[n % GAME_IDS.length] as GameId;
	// Every game meets every level and model in turn, so the findings page can compare them like for like.
	const level = LEVELS[Math.floor(n / GAME_IDS.length) % LEVELS.length];
	const models = MODEL_IDS.filter((m) => game !== "cliche" || hasLogprobs(m));
	const model = models[Math.floor(n / (GAME_IDS.length * LEVELS.length)) % models.length];
	const players = table(people);
	const byId = new Map(players.map((p) => [p.id, p]));
	const party = `S${BATCH.toString(36).toUpperCase()}${n.toString(36).toUpperCase().padStart(2, "0")}`;
	const gameId = `sim-${party}-${game}`;
	const start = startTime();
	let now = start;
	let writes: Promise<unknown> = Promise.resolve();
	const write = (work: () => Promise<unknown>) => {
		writes = writes.then(work).catch((e) => console.error(party, e));
	};
	const apertus = throttled(
		createApertus(env, (call: CallRecord) => write(() => recordCall(DB, { ...call, at: now }, { party, game }, "sim")), model),
	);
	const jobs: [number, () => Promise<unknown>][] = [];
	const runner = new GameRunner(gameId, game, GAME_SERVERS[game], apertus, {
		record: () => {},
		run: (job, work) => jobs.push([job, work]),
		emit: (id: string, draft: EvidenceDraft) => {
			const evidence: Evidence = {
				...draft,
				id,
				game,
				party,
				createdAt: now,
				model: apertus.model,
				answers: draft.answers.filter((a) => byId.get(a.playerId)?.share),
			};
			write(() => recordEvidence(DB, evidence, gameId, (id) => byId.get(id), "sim"));
		},
		amend: (id, patch) => write(() => amendEvidence(DB, id, patch)),
	});
	const moved = new Set<string>();
	runner.start(players, now, Math.floor(random() * 2 ** 31), level);
	for (let step = 0; step < 600 && !runner.finished; step++) {
		now += 2000 + Math.floor(random() * 3000);
		for (let job = jobs.shift(); job; job = jobs.shift()) {
			const [id, work] = job;
			await work().then(
				(value) => runner.settle(id, true, value, now),
				(error) => runner.settle(id, false, String(error), now),
			);
		}
		if (runner.finished) break;
		let acted = false;
		for (const p of players) {
			const view = runner.view(p.id, now) as View | null;
			const key = `${p.id}:${runner.round}:${view?.phase}`;
			if (!view || moved.has(key)) continue;
			const action = move(game, view, runner.state as Hidden, p);
			if (!action) continue;
			moved.add(key);
			runner.act(p.id, action, now);
			acted = true;
		}
		if (!acted && jobs.length === 0) runner.timeout(now);
	}
	write(() =>
		recordGame(DB, { id: gameId, party, game, startedAt: start, endedAt: now, model: apertus.model, log: runner.log, source: "sim" }),
	);
	await writes;
	console.log(
		`${n + 1}/${GAMES} ${game} ${players.map((p) => p.canton).join(",")} ${level} ${model} apertus=${runner.apertusScore} ${runner.finished ? "" : "UNFINISHED"}`,
	);
}

let next = 0;
await Promise.all(
	Array.from({ length: PARALLEL }, async () => {
		while (next < GAMES) await simulate(next++);
	}),
);
await dispose();
