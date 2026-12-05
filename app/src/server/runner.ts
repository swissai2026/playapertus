import { GAMES, type GameId } from "../shared/games";
import { DEFAULT_LEVEL, type Level } from "../shared/levels";
import type { Apertus } from "./apertus";
import { scaled } from "./clock";
import { type AnyGameServer, type EvidenceDraft, type EvidencePatch, type GameContext, type GamePlayer, mulberry32 } from "./engine";

/**
 * Every input that can change a game. Replaying the same events gives the
 * same game, so a log is enough to persist, debug or publish a game.
 */
export type GameEvent =
	| { k: "start"; at: number; seed: number; players: GamePlayer[]; level: Level }
	| { k: "roster"; at: number; players: GamePlayer[] }
	| { k: "act"; at: number; player: string; action: unknown }
	| { k: "timeout"; at: number }
	| { k: "settle"; at: number; job: number; ok: boolean; value: unknown };

export interface RunnerEffects {
	/** Persist the event; called for live events only. */
	record(event: GameEvent): void;
	/** Run async work for a job, then call `runner.settle`. Live only. */
	run(job: number, work: () => Promise<unknown>): void;
	emit(id: string, draft: EvidenceDraft): void;
	amend(id: string, patch: EvidencePatch): void;
}

interface PendingJob {
	work: () => Promise<unknown>;
	apply: (state: unknown, result: unknown, ctx: GameContext<unknown>) => unknown;
	fail: (state: unknown, error: unknown, ctx: GameContext<unknown>) => unknown;
}

/** Runs one game from its events. Pure apart from the effects it is given. */
export class GameRunner {
	state: unknown = null;
	scores: Record<string, number> = {};
	apertusScore = 0;
	deadline: number | null = null;
	/** Length of the current timed phase, so clients can draw progress. */
	phaseMs: number | null = null;
	readonly log: GameEvent[] = [];

	private players: GamePlayer[] = [];
	private level: Level = DEFAULT_LEVEL;
	private rngState = 0;
	private random = () => 0;
	private jobs = 0;
	private emitted = 0;
	private pending = new Map<number, PendingJob>();
	private replaying = false;

	constructor(
		/** Unique id of this game instance; evidence ids derive from it. */
		readonly instance: string,
		readonly id: GameId,
		private game: AnyGameServer,
		private apertus: Apertus,
		private effects: RunnerEffects,
	) {}

	/** Rebuild a game from a stored log without re-running side effects. */
	static replay(instance: string, id: GameId, game: AnyGameServer, apertus: Apertus, effects: RunnerEffects, log: GameEvent[]): GameRunner {
		const runner = new GameRunner(instance, id, game, apertus, effects);
		runner.replaying = true;
		for (const event of log) runner.apply(event);
		runner.replaying = false;
		return runner;
	}

	/** Jobs whose result never arrived (e.g. the object was evicted mid-call): run them again. */
	resumePending() {
		for (const [job, p] of this.pending) this.effects.run(job, p.work);
	}

	get finished(): boolean {
		return this.state !== null && this.game.finished(this.state);
	}

	get round(): number {
		return this.game.round(this.state);
	}

	get rounds(): number {
		return this.game.rounds?.(this.state) ?? GAMES[this.id].rounds;
	}

	get phase(): string {
		return this.game.phase(this.state);
	}

	view(viewer: string | null, now: number): unknown {
		return this.game.view(this.state, viewer, this.context(now));
	}

	start(players: GamePlayer[], at = Date.now(), seed = Math.floor(Math.random() * 2 ** 31), level = DEFAULT_LEVEL) {
		this.apply({ k: "start", at, seed, players, level });
	}

	roster(players: GamePlayer[], at = Date.now()) {
		this.apply({ k: "roster", at, players });
	}

	act(player: string, action: unknown, at = Date.now()) {
		this.apply({ k: "act", at, player, action });
	}

	timeout(at = Date.now()) {
		this.apply({ k: "timeout", at });
	}

	settle(job: number, ok: boolean, value: unknown, at = Date.now()) {
		this.apply({ k: "settle", at, job, ok, value });
	}

	private apply(event: GameEvent) {
		if (event.k !== "start" && this.state === null) return;
		if (event.k === "settle" && !this.pending.has(event.job)) return;
		if (event.k === "act" && !this.players.some((p) => p.id === event.player)) return;
		this.log.push(event);
		if (!this.replaying) this.effects.record(event);
		const ctx = this.context(event.at);
		switch (event.k) {
			case "start":
				this.players = event.players;
				this.level = event.level ?? DEFAULT_LEVEL;
				this.rngState = event.seed;
				this.random = this.seeded();
				this.state = this.game.start(ctx);
				break;
			case "roster":
				this.players = event.players;
				if (this.game.roster) this.state = this.game.roster(this.state, ctx);
				break;
			case "act":
				this.state = this.game.act(this.state, event.player, event.action, ctx);
				break;
			case "timeout":
				this.state = this.game.timeout(this.state, ctx);
				break;
			case "settle": {
				const job = this.pending.get(event.job) as PendingJob;
				this.pending.delete(event.job);
				this.state = event.ok ? job.apply(this.state, event.value, ctx) : job.fail(this.state, event.value, ctx);
				break;
			}
		}
	}

	/** A seeded PRNG whose position survives replay (it only advances through game calls). */
	private seeded(): () => number {
		const next = mulberry32(this.rngState);
		return () => {
			const value = next();
			this.rngState = (this.rngState + 0x6d2b79f5) >>> 0;
			return value;
		};
	}

	private context(now: number): GameContext<unknown> {
		return {
			now,
			apertus: this.apertus,
			level: this.level,
			players: () => this.players.filter((p) => p.connected),
			player: (id) => this.players.find((p) => p.id === id),
			random: () => this.random(),
			deadline: (ms) => {
				const length = ms === null ? null : scaled(ms);
				this.deadline = length === null ? null : now + length;
				this.phaseMs = length;
			},
			award: (id, points) => {
				this.scores[id] = (this.scores[id] ?? 0) + points;
			},
			awardApertus: (points) => {
				this.apertusScore += points;
			},
			emit: (draft) => {
				this.emitted += 1;
				const id = `${this.instance}-${this.emitted}`;
				if (!this.replaying) this.effects.emit(id, draft);
				return id;
			},
			amend: (id, patch) => {
				if (!this.replaying) this.effects.amend(id, patch);
			},
			spawn: (work, apply, fail) => {
				this.jobs += 1;
				const job = this.jobs;
				this.pending.set(job, { work, apply, fail } as PendingJob);
				if (!this.replaying) this.effects.run(job, work);
			},
		};
	}
}
