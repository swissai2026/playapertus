import { type Connection, type ConnectionContext, Server, type WSMessage } from "partyserver";
import type { Evidence } from "../shared/evidence";
import type { GameId } from "../shared/games";
import { defaultLanguages } from "../shared/languages";
import { DEFAULT_LEVEL, type Level } from "../shared/levels";
import { majorityLocale } from "../shared/locale";
import type { Look } from "../shared/look";
import {
	type ClientMessage,
	type ErrorCode,
	INTRO_TOKEN,
	type PlayerCard,
	type PlayerView,
	type Profile,
	type RoomView,
	type ServerMessage,
	type StageView,
	type Standing,
	skipToken,
	startProblem,
} from "../shared/protocol";
import { type Apertus, createApertus } from "./apertus";
import { scaled } from "./clock";
import { amendEvidence, recordCall, recordEvidence, recordGame, upsertPlayer } from "./db/store";
import type { EvidenceDraft, EvidencePatch, GamePlayer, Viewer } from "./engine";
import { clearMark, dropFlag, type FlagState, flagView, openFlags, saveFlag, setMark } from "./flags";
import { GAME_SERVERS } from "./games";
import { type GameEvent, GameRunner } from "./runner";
import { clientMessageSchema } from "./schemas";
import { PLAYER_HEADER } from "./session";

interface PlayerRecord extends Profile {
	id: string;
	joinedAt: number;
	/** Total points across games in this party. */
	total: number;
}

type Stage =
	| { kind: "lobby" }
	| { kind: "intro"; game: GameId; deadline: number; ready: string[] }
	/** The running game lives in memory as a GameRunner, rebuilt from its log. */
	| { kind: "game"; game: GameId; id: string; startedAt: number }
	| { kind: "podium"; game: GameId; standings: Standing[]; apertus: number; cards: Record<string, PlayerCard> };

interface RoomState {
	createdAt: number;
	players: Record<string, PlayerRecord>;
	kicked: string[];
	stage: Stage;
	/** What the host picked for the last game; "play again" keeps it. */
	level?: Level;
	/** The Apertus model of the last game; persisted so a restart replays the game against the same model. */
	model?: string;
	/** The host's look, for the big screen. */
	look?: Look;
	/** "Not right?" flags on the reveal now on screen. */
	flag?: FlagState;
	/** When the last player left during an intro or game; the room closes it if nobody returns. */
	emptySince?: number;
}

interface ConnState {
	player: string | null;
}

const EMPTY = (): RoomState => ({ createdAt: Date.now(), players: {}, kicked: [], stage: { kind: "lobby" } });

const ROOM_KEY = "room";
/** Longest the rules stay up; usually everyone taps "ready" sooner. */
const INTRO_MS = scaled(30_000);
/** How long a room with a game or intro running may stay without a single player. */
const EMPTY_MS = scaled(30_000);
/** How long a room in the lobby or on the podium is kept without a single player; then its code starts fresh. */
const ROOM_TTL_MS = scaled(24 * 60 * 60_000);
/** Game events are stored one per key (`log:000042`) so recording one is O(1). */
const LOG_PREFIX = "log:";
const logKey = (n: number) => `${LOG_PREFIX}${String(n).padStart(6, "0")}`;

/** One party: its players, the running game and its timers. */
export class Party extends Server<Env> {
	static override options = { hibernate: true };

	private room: RoomState = EMPTY();
	private apertus!: Apertus;
	private runner: GameRunner | null = null;
	/** Evidence writes in order, so an amendment never lands before its insert. */
	private writes: Promise<unknown> = Promise.resolve();

	override onStart() {
		this.room = this.ctx.storage.kv.get<RoomState>(ROOM_KEY) ?? EMPTY();
		this.apertus = this.apertusFor(this.room.model);
		const stage = this.room.stage;
		if (stage.kind === "game") {
			const log = [...this.ctx.storage.kv.list<GameEvent>({ prefix: LOG_PREFIX })].map(([, event]) => event);
			this.runner = GameRunner.replay(
				stage.id,
				stage.game,
				GAME_SERVERS[stage.game],
				this.apertus,
				this.effects(stage.id, log.length),
				log,
			);
			this.runner.resumePending();
		}
	}

	/** A client for `model`, or for the deployment's default model; records every call. */
	private apertusFor(model: string | undefined): Apertus {
		return createApertus(
			this.env,
			(call) => {
				const game = "game" in this.room.stage ? this.room.stage.game : null;
				this.ctx.waitUntil(recordCall(this.env.DB, call, { party: this.name, game }).catch(console.error));
			},
			model,
		);
	}

	override async onConnect(connection: Connection<ConnState>, { request }: ConnectionContext) {
		const url = new URL(request.url);
		const player = url.searchParams.get("role") !== "screen" ? request.headers.get(PLAYER_HEADER) : null;
		if (player && this.room.kicked.includes(player)) {
			this.send(connection, { t: "error", code: "kicked" });
			connection.close(4003, "kicked");
			return;
		}
		connection.setState({ player });
		if (player && this.runner && this.room.players[player]) await this.step((r) => r.roster(this.gamePlayers()));
		else this.sendRoom(connection);
		await this.watchEmpty();
	}

	override async onClose(connection: Connection<ConnState>) {
		const player = connection.state?.player;
		if (player && this.runner) await this.step((r) => r.roster(this.gamePlayers(connection)));
		else if (this.room.stage.kind === "intro") await this.startIfReady(this.room.stage, connection);
		else this.broadcastRoom();
		await this.watchEmpty(connection);
	}

	override async onMessage(connection: Connection<ConnState>, raw: WSMessage) {
		if (typeof raw !== "string") return;
		let parsed: ClientMessage;
		try {
			parsed = clientMessageSchema.parse(JSON.parse(raw));
		} catch {
			return this.send(connection, { t: "error", code: "bad-action" });
		}
		const error = await this.handle(connection.state?.player ?? null, parsed);
		if (error) this.send(connection, { t: "error", code: error });
	}

	override async onAlarm() {
		const stage = this.room.stage;
		const now = Date.now();
		if (this.room.emptySince !== undefined && now + 50 >= this.room.emptySince + this.emptyLimit()) {
			if (stage.kind === "intro" || stage.kind === "game") await this.toLobby();
			else await this.forget();
			return;
		}
		if (stage.kind === "intro") {
			if (stage.deadline > now + 50) await this.arm();
			else if ((await this.startGame(stage.game)) !== null) await this.toLobby();
			return;
		}
		const deadline = this.runner?.deadline;
		if (deadline === null || deadline === undefined) {
			await this.arm();
			return;
		}
		if (deadline > now + 50) {
			await this.arm();
			return;
		}
		await this.step((r) => r.timeout());
	}

	private async handle(player: string | null, msg: ClientMessage): Promise<ErrorCode | null> {
		if (msg.t === "react") {
			if (player) this.broadcast(JSON.stringify({ t: "react", from: player, reaction: msg.reaction } satisfies ServerMessage));
			return null;
		}
		if (!player) return "bad-action";

		if (msg.t === "flag" || msg.t === "unflag") return this.flagReveal(player, msg);

		if (msg.t === "profile") {
			const existing = this.room.players[player];
			const record: PlayerRecord = { ...msg.profile, id: player, joinedAt: existing?.joinedAt ?? Date.now(), total: existing?.total ?? 0 };
			this.room.players[player] = record;
			this.ctx.waitUntil(upsertPlayer(this.env.DB, record).catch(console.error));
			if (this.runner) {
				await this.step((r) => r.roster(this.gamePlayers()));
			} else await this.commit();
			return null;
		}

		if (msg.t === "ready") {
			const stage = this.room.stage;
			if (stage.kind !== "intro" || stage.ready.includes(player)) return null;
			stage.ready.push(player);
			if (this.allReady(stage)) return this.startGame(stage.game);
			await this.commit();
			return null;
		}

		if (msg.t === "act") {
			const runner = this.runner;
			if (!runner) return "bad-action";
			const action = GAME_SERVERS[runner.id].actions.safeParse(msg.action);
			if (!action.success) return "bad-action";
			await this.step((r) => r.act(player, action.data));
			return null;
		}

		if (this.hostId() !== player) return "not-host";

		switch (msg.t) {
			case "start":
				this.room.level = msg.level;
				this.room.model = msg.model;
				this.apertus = this.apertusFor(msg.model);
				return this.introduce(msg.game);
			case "skip": {
				const stage = this.room.stage;
				if (stage.kind === "intro" && msg.at === INTRO_TOKEN) return this.startGame(stage.game);
				if (stage.kind === "game" && this.runner && msg.at === skipToken(this.runner.round, this.runner.phase)) {
					await this.step((r) => r.timeout());
				}
				return null;
			}
			case "lobby":
				await this.toLobby();
				return null;
			case "look":
				this.room.look = msg.look;
				await this.commit();
				return null;
			case "kick": {
				if (msg.player === player) return "bad-action";
				delete this.room.players[msg.player];
				this.room.kicked.push(msg.player);
				for (const c of this.getConnections<ConnState>()) {
					if (c.state?.player === msg.player) {
						this.send(c, { t: "error", code: "kicked" });
						c.close(4003, "kicked");
					}
				}
				if (this.runner) await this.step((r) => r.roster(this.gamePlayers()));
				else await this.commit();
				return null;
			}
		}
	}

	/** A player says the reveal on screen is not right, or takes it back. Never blocks the game. */
	private async flagReveal(player: string, msg: Extract<ClientMessage, { t: "flag" | "unflag" }>): Promise<ErrorCode | null> {
		const flag = this.room.flag;
		const record = this.room.players[player];
		if (!record || !flag || flag.evidence !== msg.evidence || this.runner?.phase !== "reveal") return "bad-action";
		if (msg.t === "flag") {
			const mark = setMark(flag, player, msg, record.share);
			this.write(() => saveFlag(this.env.DB, flag.evidence, player, mark, Date.now()));
		} else {
			clearMark(flag, player);
			this.write(() => dropFlag(this.env.DB, flag.evidence, player));
		}
		await this.commit();
		return null;
	}

	private async toLobby() {
		this.endGame();
		this.room.stage = { kind: "lobby" };
		this.markEmpty();
		await this.arm();
		await this.commit();
	}

	/** An abandoned room: everything it stored goes, so its code starts fresh. Its rounds are already in D1. */
	private async forget() {
		this.endGame();
		await this.ctx.storage.deleteAll();
		this.room = EMPTY();
		this.apertus = this.apertusFor(undefined);
		this.broadcastRoom();
	}

	/** A running game or intro goes back to the lobby soon; a waiting room is kept for a day. */
	private emptyLimit(): number {
		const kind = this.room.stage.kind;
		return kind === "intro" || kind === "game" ? EMPTY_MS : ROOM_TTL_MS;
	}

	/** One alarm for the soonest of the intro or phase deadline and the empty-room limit. */
	private async arm() {
		const stage = this.room.stage;
		const times: number[] = [];
		if (stage.kind === "intro") times.push(stage.deadline);
		const deadline = this.runner?.deadline;
		if (stage.kind === "game" && typeof deadline === "number") times.push(deadline);
		if (this.room.emptySince !== undefined) times.push(this.room.emptySince + this.emptyLimit());
		if (times.length) await this.ctx.storage.setAlarm(Math.min(...times));
		else await this.ctx.storage.deleteAlarm();
	}

	/** Track whether the room has any player left; `closing` is a connection going away. */
	private async watchEmpty(closing?: Connection) {
		if (!this.markEmpty(closing)) return;
		await this.arm();
		await this.commit();
	}

	/** Note since when the room has had no player connected; true if that changed. */
	private markEmpty(closing?: Connection): boolean {
		const here = this.connectedIds(closing).size > 0;
		if (here === (this.room.emptySince === undefined)) return false;
		if (here) delete this.room.emptySince;
		else this.room.emptySince = Date.now();
		return true;
	}

	private allReady(stage: Extract<Stage, { kind: "intro" }>, closing?: Connection): boolean {
		const active = this.activePlayers(closing);
		return active.length > 0 && active.every((p) => stage.ready.includes(p.id));
	}

	/** Someone left while the rules were up: start if everyone still here is ready. */
	private async startIfReady(stage: Extract<Stage, { kind: "intro" }>, closing: Connection) {
		if (this.allReady(stage, closing) && (await this.startGame(stage.game, closing)) === null) return;
		await this.commit();
	}

	/** Show the rules first, unless the room just played this game. */
	private async introduce(game: GameId): Promise<ErrorCode | null> {
		const problem = startProblem(game, this.activePlayers(), this.apertus.model);
		if (problem) return problem;
		const stage = this.room.stage;
		if (stage.kind === "podium" && stage.game === game) return this.startGame(game);
		this.endGame();
		const deadline = Date.now() + INTRO_MS;
		this.room.stage = { kind: "intro", game, deadline, ready: [] };
		await this.arm();
		await this.commit();
		return null;
	}

	private async startGame(game: GameId, closing?: Connection): Promise<ErrorCode | null> {
		const problem = startProblem(game, this.activePlayers(closing), this.apertus.model);
		if (problem) return problem;
		this.endGame();
		const stage = { kind: "game" as const, game, id: crypto.randomUUID(), startedAt: Date.now() };
		this.room.stage = stage;
		this.runner = new GameRunner(stage.id, game, GAME_SERVERS[game], this.apertus, this.effects(stage.id));
		await this.step((r) => r.start(this.gamePlayers(closing), undefined, undefined, this.room.level ?? DEFAULT_LEVEL));
		return null;
	}

	/** Drop the running game; late async results then have nowhere to land. */
	private endGame() {
		this.runner = null;
		delete this.room.flag;
		for (const [key] of this.ctx.storage.kv.list({ prefix: LOG_PREFIX })) this.ctx.storage.kv.delete(key);
	}

	private effects(gameId: string, recorded = 0) {
		return {
			record: (event: GameEvent) => {
				this.ctx.storage.kv.put(logKey(recorded), event);
				recorded += 1;
			},
			run: (job: number, work: () => Promise<unknown>) => {
				this.ctx.waitUntil(
					work().then(
						(value) => this.settle(gameId, job, true, value),
						(error) => {
							console.error("game job failed", error);
							return this.settle(gameId, job, false, String(error));
						},
					),
				);
			},
			emit: (id: string, draft: EvidenceDraft) => this.emit(id, draft),
			amend: (id: string, patch: EvidencePatch) => this.write(() => amendEvidence(this.env.DB, id, patch)),
		};
	}

	private async settle(gameId: string, job: number, ok: boolean, value: unknown) {
		const stage = this.room.stage;
		if (stage.kind !== "game" || stage.id !== gameId) return;
		await this.step((r) => r.settle(job, ok, value));
	}

	/** Apply inputs to the running game, then handle its end, timers and broadcast. */
	private async step(fn: (runner: GameRunner) => void) {
		const runner = this.runner;
		const stage = this.room.stage;
		if (!runner || stage.kind !== "game") return;
		try {
			fn(runner);
		} catch (error) {
			console.error("game transition failed", error);
		}
		if (runner.phase !== "reveal") delete this.room.flag;
		if (runner.finished) {
			await this.finish(runner, stage);
		} else await this.arm();
		await this.commit();
	}

	private async finish(runner: GameRunner, stage: Extract<Stage, { kind: "game" }>) {
		for (const [id, points] of Object.entries(runner.scores)) {
			const p = this.room.players[id];
			if (p) p.total += points;
		}
		this.ctx.waitUntil(
			recordGame(this.env.DB, {
				id: stage.id,
				party: this.name,
				game: stage.game,
				startedAt: stage.startedAt,
				endedAt: Date.now(),
				model: this.apertus.model,
				log: runner.log,
			}).catch(console.error),
		);
		this.room.stage = {
			kind: "podium",
			game: stage.game,
			apertus: runner.apertusScore,
			standings: Object.values(this.room.players)
				.map((p) => ({ id: p.id, name: p.name, score: runner.scores[p.id] ?? 0 }))
				.sort((a, b) => b.score - a.score),
			cards: Object.fromEntries(Object.keys(this.room.players).map((id) => [id, runner.card(id)])),
		};
		this.endGame();
		this.markEmpty();
		await this.arm();
	}

	private emit(id: string, draft: EvidenceDraft) {
		const stage = this.room.stage;
		if (stage.kind !== "game") return;
		this.room.flag = openFlags(id);
		const evidence: Evidence = {
			...draft,
			id,
			game: stage.game,
			party: this.name,
			createdAt: Date.now(),
			model: this.apertus.model,
			answers: draft.answers.filter((a) => this.room.players[a.playerId]?.share),
		};
		this.write(async () => {
			await recordEvidence(this.env.DB, evidence, stage.id, (p) => this.room.players[p]);
			await this.env.Pulse.getByName("data").announce(evidence);
		});
	}

	private write(work: () => Promise<unknown>) {
		this.writes = this.writes.then(work).catch(console.error);
		this.ctx.waitUntil(this.writes);
	}

	/** Players with an open connection; `closing` is one that is going away right now. */
	private connectedIds(closing?: Connection): Set<string> {
		const ids = new Set<string>();
		for (const c of this.getConnections<ConnState>()) {
			if (c.state?.player && c.id !== closing?.id) ids.add(c.state.player);
		}
		return ids;
	}

	private activePlayers(closing?: Connection): PlayerRecord[] {
		const connected = this.connectedIds(closing);
		return Object.values(this.room.players).filter((p) => connected.has(p.id));
	}

	private gamePlayers(closing?: Connection): GamePlayer[] {
		const connected = this.connectedIds(closing);
		return Object.values(this.room.players)
			.sort((a, b) => a.joinedAt - b.joinedAt)
			.map(({ id, name, canton, locale, languages, share }) => ({
				id,
				name,
				canton,
				locale,
				languages: languages.length ? languages : defaultLanguages(canton, locale),
				share,
				connected: connected.has(id),
			}));
	}

	/** The host is the earliest-joined player who is connected right now. */
	private hostId(): string | null {
		return this.activePlayers().sort((a, b) => a.joinedAt - b.joinedAt)[0]?.id ?? null;
	}

	private async commit() {
		this.ctx.storage.kv.put(ROOM_KEY, this.room);
		this.broadcastRoom();
	}

	private broadcastRoom() {
		for (const c of this.getConnections<ConnState>()) this.sendRoom(c);
	}

	private sendRoom(connection: Connection<ConnState>) {
		this.send(connection, { t: "room", room: this.view(connection.state?.player ?? null) });
	}

	private send(connection: Connection, message: ServerMessage) {
		connection.send(JSON.stringify(message));
	}

	private view(viewer: Viewer): RoomView {
		const connected = this.connectedIds();
		const host = this.hostId();
		const runner = this.runner;
		const scores = runner?.standing;
		const players: PlayerView[] = Object.values(this.room.players)
			.sort((a, b) => a.joinedAt - b.joinedAt)
			.map((p) => ({
				id: p.id,
				name: p.name,
				canton: p.canton,
				connected: connected.has(p.id),
				host: p.id === host,
				score: scores ? (scores[p.id] ?? 0) : p.total,
				streak: runner?.streak(p.id) ?? 0,
			}));
		return {
			code: this.name,
			you: viewer,
			players,
			stage: this.stageView(viewer),
			now: Date.now(),
			model: this.apertus.model,
			locale: majorityLocale(Object.values(this.room.players)),
			level: this.room.level ?? DEFAULT_LEVEL,
			look: this.room.look ?? null,
		};
	}

	private stageView(viewer: Viewer): StageView {
		const stage = this.room.stage;
		if (stage.kind === "lobby") return stage;
		if (stage.kind === "intro") return { ...stage, duration: INTRO_MS };
		if (stage.kind === "podium") {
			return { kind: "podium", game: stage.game, standings: stage.standings, apertusScore: stage.apertus, cards: stage.cards ?? {} };
		}
		const runner = this.runner;
		if (!runner) return { kind: "lobby" };
		return {
			kind: "game",
			game: stage.game,
			round: runner.round,
			rounds: runner.rounds,
			phase: runner.phase,
			deadline: runner.deadline,
			duration: runner.phaseMs,
			view: runner.view(viewer, Date.now()),
			flag: runner.phase === "reveal" ? flagView(this.room.flag, viewer) : null,
			board: runner.board(),
		};
	}
}
